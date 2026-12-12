import { createHash } from 'node:crypto';
import { HttpError } from './errors.js';

const DEFAULT_BASE_URL = 'https://fibextelecom.saeplus.com';
const DEFAULT_EMPRESA = 'wave';
const DEFAULT_SESSION_TTL_MS = 1200_000;
const DEFAULT_CAMPOS_TTL_MS = 600_000;
const DEFAULT_CACHE_TTL_MS = 45_000;
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_LENGTH = 500;

const ALLOWED_PATHS = new Set([
  '/',
  '/Seguridad/cargador.php',
  '/controlador.php',
  '/controlador_datatable.php',
]);

const ALLOWED_CONTROLADOR_ACTIONS = new Set([
  'Seguridad.iniciar_sesion',
  'Seguridad.session_activa',
  'ordenes_tecnicos.cargar_campos_listado',
]);

const ALLOWED_DATATABLE_ACTIONS = new Set([
  'ordenes_tecnicos.LitsdoAsiganrImprimirOrden_new',
]);

const SLA_COLOR_MAP = {
  '#A9D86E': { code: 'ok', label: 'Con tiempo' },
  '#FCB322': { code: 'warning', label: 'Por vencer' },
  '#FF6C60': { code: 'danger', label: 'Vencida' },
};

const clientCache = new Map();

function md5Hex(text) {
  return createHash('md5').update(String(text)).digest('hex');
}

function sha1Hex(text) {
  return createHash('sha1').update(String(text)).digest('hex');
}

function cleanStr(val) {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

function extractSetCookieHeaders(headers) {
  if (!headers) return [];
  if (typeof headers.getSetCookie === 'function') {
    const list = headers.getSetCookie();
    if (Array.isArray(list)) return list;
  }
  const single = typeof headers.get === 'function' ? headers.get('set-cookie') : null;
  if (!single) return [];
  return String(single).split(/,(?=[^;,\s]+=)/);
}

function absorbCookies(jar, response) {
  for (const raw of extractSetCookieHeaders(response?.headers)) {
    const [pair] = String(raw).split(';');
    if (!pair || !pair.includes('=')) continue;
    const idx = pair.indexOf('=');
    const name = pair.slice(0, idx).trim();
    if (!name) continue;
    jar.set(name, pair.slice(idx + 1).trim());
  }
}

function serializeCookies(jar) {
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

/**
 * Parses SaePlus raw HTML color indicator into a normalized SLA enum without retaining HTML.
 */
export function parseSlaFromColor(colorHtml) {
  const raw = cleanStr(colorHtml);
  if (!raw) {
    return { code: 'unknown', label: 'Sin indicador' };
  }
  const match = raw.match(/color\s*:\s*(#[0-9a-f]{6})\b/i);
  if (!match) {
    return { code: 'unknown', label: 'Sin indicador' };
  }
  const hex = match[1].toUpperCase();
  return SLA_COLOR_MAP[hex] || { code: 'unknown', label: 'Sin indicador' };
}

/**
 * Normalizes a raw SaePlus datatable row into a safe, PII-sanitized-structure DTO (no raw HTML).
 */
export function normalizeSaeOrder(raw) {
  const row = raw && typeof raw === 'object' ? raw : {};
  const slaInfo = parseSlaFromColor(row.color);

  return {
    idOrden: cleanStr(row.id_orden),
    nroOrden: cleanStr(row.nro_orden),
    nroContrato: cleanStr(row.nro_contrato),
    cliente: cleanStr(row.cliente),
    statusOrden: cleanStr(row.status_orden),
    tipoOrden: cleanStr(row.nombre_tipo_orden),
    detalleTipoOrden: cleanStr(row.nombre_det_orden),
    fechaOrden: cleanStr(row.fecha_orden),
    fechaCompromiso: cleanStr(row.fecha_compromiso),
    observacion: cleanStr(row.detalle_orden),
    franquicia: cleanStr(row.nombre_franq),
    ciudad: cleanStr(row.nombre_ciudad),
    sector: cleanStr(row.nombre_sector),
    grupoTrabajo: cleanStr(row.nombre_grupo),
    razon: cleanStr(row.nombre_razon),
    tiempoAtencion: cleanStr(row.tiempo_atencion),
    tiempoTranscurrido: cleanStr(row.tiempo_transcurrido),
    sla: slaInfo.code,
    slaLabel: slaInfo.label,
    hasRejections: cleanStr(row.histrech).toLowerCase() === 't',
  };
}

function logEvent(level, payload) {
  const line = JSON.stringify({ level, scope: 'saeplus', ...payload });
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

/**
 * Creates a read-only, single-flight SaePlus client with in-memory cookie jar and snapshot cache.
 */
export function createSaePlusClient(options = {}) {
  const baseUrl = cleanStr(options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const empresa = cleanStr(options.empresa || DEFAULT_EMPRESA);
  const user = cleanStr(options.user);
  const password = String(options.password ?? '');
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const now = options.now || (() => Date.now());
  const sessionTtlMs = Number(options.sessionTtlMs) || DEFAULT_SESSION_TTL_MS;
  const camposTtlMs = Number(options.camposTtlMs) || DEFAULT_CAMPOS_TTL_MS;
  const cacheTtlMs = Number(options.cacheTtlMs) || DEFAULT_CACHE_TTL_MS;
  const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS;
  const maxLength = Number(options.maxLength) || DEFAULT_MAX_LENGTH;

  const jar = new Map();
  let authenticatedAt = 0;
  let lastActivityAt = 0;
  let cachedCampos = null;
  let cachedCamposAt = 0;
  let snapshotCache = null;
  let snapshotAt = 0;
  let inFlightRefresh = null;
  let mutexQueue = Promise.resolve();

  function clearSession() {
    jar.clear();
    authenticatedAt = 0;
    lastActivityAt = 0;
  }

  function clearState() {
    clearSession();
    cachedCampos = null;
    cachedCamposAt = 0;
    snapshotCache = null;
    snapshotAt = 0;
  }

  function runSerialized(fn) {
    const next = mutexQueue.then(fn, fn);
    mutexQueue = next.catch(() => {});
    return next;
  }

  async function rawRequest(path, { method = 'GET', form = null } = {}) {
    if (!ALLOWED_PATHS.has(path)) {
      throw new HttpError(500, 'Ruta SaePlus no autorizada', 'SAE_ALLOWLIST_ERROR');
    }

    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    const headers = {
      Referer: `${baseUrl}/`,
    };
    const cookieStr = serializeCookies(jar);
    if (cookieStr) {
      headers.Cookie = cookieStr;
    }

    const init = {
      method,
      headers,
      ...(controller ? { signal: controller.signal } : {}),
    };

    if (method === 'POST') {
      headers['Content-Type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      headers['X-Requested-With'] = 'XMLHttpRequest';
      if (jar.has('XSRF-TOKEN')) {
        headers['X-CSRF-Token'] = jar.get('XSRF-TOKEN');
      }
      init.body = new URLSearchParams(form || {}).toString();
    }

    try {
      const response = await fetchImpl(`${baseUrl}${path}`, init);
      absorbCookies(jar, response);
      return response;
    } catch (err) {
      if (err?.name === 'AbortError') {
        throw new HttpError(504, 'Tiempo de espera agotado al consultar SaePlus', 'SAE_UPSTREAM_ERROR');
      }
      throw new HttpError(502, 'Error de conexión con SaePlus', 'SAE_UPSTREAM_ERROR');
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  }

  async function parseJsonContract(response, actionLabel) {
    let text = '';
    if (typeof response.text === 'function') {
      text = await response.text();
    } else if (typeof response.json === 'function') {
      const parsed = await response.json();
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new HttpError(502, 'SaePlus devolvió una respuesta inesperada', 'SAE_CONTRACT_ERROR');
      }
      return parsed;
    }

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      logEvent('error', { action: actionLabel, status: response?.status ?? 0, ok: false, code: 'SAE_CONTRACT_ERROR' });
      throw new HttpError(502, 'SaePlus devolvió una respuesta inesperada', 'SAE_CONTRACT_ERROR');
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new HttpError(502, 'SaePlus devolvió una respuesta inesperada', 'SAE_CONTRACT_ERROR');
    }
    return parsed;
  }

  function isSessionRejected(status, body) {
    return (
      body?.retorno === false ||
      status === 401 ||
      status === 403 ||
      Number(body?.code) === 401 ||
      Number(body?.code) === 403
    );
  }

  function isDatatableError(status, body) {
    return (
      isSessionRejected(status, body) ||
      body?.success === false ||
      (typeof body?.error === 'string' && body.error.trim() !== '')
    );
  }

  async function callControladorWithStatus(clase, accion, datos) {
    const key = `${clase}.${accion}`;
    if (!ALLOWED_CONTROLADOR_ACTIONS.has(key)) {
      throw new HttpError(500, 'Acción SaePlus no autorizada', 'SAE_ALLOWLIST_ERROR');
    }
    const startedAt = now();
    const res = await rawRequest('/controlador.php', {
      method: 'POST',
      form: {
        parametros: JSON.stringify([{ clase, accion, datos }]),
      },
    });
    const status = Number(res?.status ?? 200);
    const ok = Boolean(res?.ok);
    const body = await parseJsonContract(res, key);
    logEvent('info', {
      action: key,
      status,
      ok: ok && Boolean(body.success),
      durationMs: Math.max(0, now() - startedAt),
    });
    if (ok && key !== 'Seguridad.iniciar_sesion' && body.success && body.retorno !== false) {
      lastActivityAt = now();
    }
    return { status, ok, body };
  }

  async function callControlador(clase, accion, datos) {
    const { body } = await callControladorWithStatus(clase, accion, datos);
    return body;
  }

  async function callDatatableWithStatus(clase, accion, payload) {
    const key = `${clase}.${accion}`;
    if (!ALLOWED_DATATABLE_ACTIONS.has(key)) {
      throw new HttpError(500, 'Acción datatable SaePlus no autorizada', 'SAE_ALLOWLIST_ERROR');
    }
    const startedAt = now();
    const res = await rawRequest('/controlador_datatable.php', {
      method: 'POST',
      form: {
        datos: JSON.stringify({ clase, accion, ...payload }),
      },
    });
    const status = Number(res?.status ?? 200);
    const ok = Boolean(res?.ok);
    const body = await parseJsonContract(res, key);
    const validData = ok && !isDatatableError(status, body) && Array.isArray(body.data);
    logEvent('info', {
      action: key,
      status,
      ok: validData,
      count: validData ? body.data.length : 0,
      durationMs: Math.max(0, now() - startedAt),
    });
    if (validData) {
      lastActivityAt = now();
    }
    return { status, ok, body };
  }

  async function login() {
    clearSession();
    const resInit = await rawRequest('/', { method: 'GET' });
    if (!resInit?.ok) {
      throw new HttpError(502, 'SaePlus no está disponible en este momento', 'SAE_UPSTREAM_ERROR');
    }
    if (!jar.has('PHPSESSID')) {
      throw new HttpError(502, 'SaePlus no devolvió cookie de sesión', 'SAE_CONTRACT_ERROR');
    }

    const resCargador = await rawRequest('/Seguridad/cargador.php', {
      method: 'POST',
      form: {
        'data[accion]': 'cargar_formulario',
        'data[form]': 'login',
      },
    });
    if (!resCargador?.ok) {
      throw new HttpError(502, 'Error al cargar formulario de acceso en SaePlus', 'SAE_UPSTREAM_ERROR');
    }

    const md5Pass = md5Hex(password);
    const sha1Md5Pass = sha1Hex(md5Pass);

    const loginRes = await callControlador('Seguridad', 'iniciar_sesion', {
      login: user.toUpperCase(),
      remember_usuario: 'NO',
      remember_password: 'NO',
      empresa,
      pass_key: sha1Md5Pass,
      v_key: '',
      hab_dos_pasos: false,
      code_pass: '',
      key_to_sms: md5Pass,
      pass_key2: '',
      csrf_token: jar.get('XSRF-TOKEN') || '',
    });

    if (!loginRes.success || !jar.has('id_dispositivo')) {
      clearSession();
      throw new HttpError(
        502,
        'No se pudo autenticar en SaePlus con las credenciales configuradas',
        'SAE_AUTH_ERROR'
      );
    }

    authenticatedAt = now();
    lastActivityAt = authenticatedAt;
  }

  function hasActiveSession() {
    const latestActivity = Math.max(authenticatedAt, lastActivityAt);
    return (
      authenticatedAt > 0 &&
      jar.has('PHPSESSID') &&
      jar.has('id_dispositivo') &&
      now() - latestActivity < sessionTtlMs
    );
  }

  async function ensureSession() {
    if (!hasActiveSession()) {
      await login();
    }
  }

  async function withSessionRetry(operation) {
    await ensureSession();
    const first = await operation();
    if (first.expired) {
      clearSession();
      cachedCampos = null;
      cachedCamposAt = 0;
      await login();
      const second = await operation();
      if (second.expired) {
        clearSession();
        cachedCampos = null;
        cachedCamposAt = 0;
        throw new HttpError(502, 'La sesión de SaePlus expiró', 'SAE_AUTH_ERROR');
      }
      return second.value;
    }
    return first.value;
  }

  async function fetchColumnDefsFromApi() {
    const cols = await withSessionRetry(async () => {
      const { status, body } = await callControladorWithStatus('ordenes_tecnicos', 'cargar_campos_listado', {
        reporte: 'ASIGNAR_IMPRIMIR_ORDEN',
      });
      if (isSessionRejected(status, body)) {
        return { expired: true, value: null };
      }
      if (!body.success || !Array.isArray(body.retorno)) {
        clearSession();
        throw new HttpError(502, 'Error al consultar columnas de SaePlus', 'SAE_CONTRACT_ERROR');
      }
      return {
        expired: false,
        value: body.retorno
          .filter((c) => c && c.mostrar === 't' && c.data)
          .map((c) => ({
            data: String(c.data),
            sql: c.sql ?? '',
            tabla: c.tabla_campo ?? c.tabla ?? undefined,
          })),
      };
    });

    if (cols.length > 0) {
      cachedCampos = cols;
      cachedCamposAt = now();
    }
    return cols;
  }

  async function loadColumnDefs() {
    if (cachedCampos && cachedCampos.length > 0 && now() - cachedCamposAt < camposTtlMs) {
      return cachedCampos;
    }
    return fetchColumnDefsFromApi();
  }

  async function fetchFreshOrders() {
    const dtBody = await withSessionRetry(async () => {
      const datosTablaC = await loadColumnDefs();
      const { status, body } = await callDatatableWithStatus('ordenes_tecnicos', 'LitsdoAsiganrImprimirOrden_new', {
        tipo_fecha: 'ORDEN',
        desde: '',
        hasta: '',
        id_tipo_orden: '',
        id_det_orden: '',
        id_gt: '',
        id_franq: '',
        id_ciudad: '',
        id_sector: '',
        observacion: '',
        nro_orden: '',
        id_contrato: '',
        datos_tabla_c: datosTablaC,
        draw: 1,
        start: 0,
        length: maxLength,
        search: { value: '', regex: false },
        order: [],
        columns: [],
      });

      if (isDatatableError(status, body)) {
        return { expired: true, value: null };
      }
      if (!Array.isArray(body.data)) {
        clearSession();
        throw new HttpError(502, 'SaePlus devolvió un listado inválido de órdenes', 'SAE_CONTRACT_ERROR');
      }
      return { expired: false, value: body };
    });

    const orders = dtBody.data.map(normalizeSaeOrder);
    const parsedTotal = Number(dtBody.recordsTotal);
    const parsedFiltered = Number(dtBody.recordsFiltered);
    const totalCount = Math.max(
      orders.length,
      Number.isFinite(parsedTotal) ? parsedTotal : 0,
      Number.isFinite(parsedFiltered) ? parsedFiltered : 0
    );
    const snapshot = {
      orders,
      totalCount,
      returnedCount: orders.length,
      truncated: totalCount > orders.length,
      fetchedAt: new Date(now()).toISOString(),
    };

    snapshotCache = snapshot;
    snapshotAt = now();
    return { ...snapshot, fromCache: false };
  }

  async function fetchAsignarImprimirOrdenes({ forceRefresh = false } = {}) {
    if (!user || !password) {
      throw new HttpError(
        503,
        'Credenciales de SaePlus no configuradas en el servidor',
        'SAE_NOT_CONFIGURED'
      );
    }

    if (!forceRefresh && snapshotCache && now() - snapshotAt < cacheTtlMs) {
      return { ...snapshotCache, fromCache: true };
    }

    if (inFlightRefresh) {
      return inFlightRefresh;
    }

    const promise = runSerialized(async () => {
      if (!forceRefresh && snapshotCache && now() - snapshotAt < cacheTtlMs) {
        return { ...snapshotCache, fromCache: true };
      }
      return fetchFreshOrders();
    });

    inFlightRefresh = promise;
    try {
      return await promise;
    } finally {
      if (inFlightRefresh === promise) {
        inFlightRefresh = null;
      }
    }
  }

  async function keepAlive() {
    if (!user || !password) {
      throw new HttpError(
        503,
        'Credenciales de SaePlus no configuradas en el servidor',
        'SAE_NOT_CONFIGURED'
      );
    }

    return runSerialized(async () => {
      const result = await withSessionRetry(async () => {
        const { status, body } = await callControladorWithStatus('Seguridad', 'session_activa', {});
        if (body?.retorno === false || status === 401 || Number(body?.code) === 401) {
          return { expired: true, value: null };
        }
        if (status === 403 || Number(body?.code) === 403) {
          return { expired: false, value: { forbidden: true } };
        }
        if (!body?.success) {
          throw new HttpError(502, 'Error al mantener sesión activa en SaePlus', 'SAE_CONTRACT_ERROR');
        }
        return {
          expired: false,
          value: {
            ok: true,
            serverTime: cleanStr(body.retorno),
          },
        };
      });

      if (result?.forbidden) {
        await fetchColumnDefsFromApi();
        return {
          ok: true,
          serverTime: '',
          fallback: 'cargar_campos_listado',
        };
      }
      return result;
    });
  }

  return {
    fetchAsignarImprimirOrdenes,
    keepAlive,
    clearState,
  };
}

/**
 * Returns a cached SaePlus client keyed by tenant base URL, empresa, and user.
 */
export function getSaePlusClient(env, overrides = {}) {
  const baseUrl = cleanStr(overrides.baseUrl || env?.SAE_BASE_URL || DEFAULT_BASE_URL);
  const empresa = cleanStr(overrides.empresa || env?.SAE_EMPRESA || DEFAULT_EMPRESA);
  const user = cleanStr(overrides.user ?? env?.SAE_USER);
  const password = String(overrides.password ?? env?.SAE_PASSWORD ?? '');

  if (!user || !password) {
    return createSaePlusClient({ baseUrl, empresa, user, password, ...overrides });
  }

  const key = `${baseUrl}|${empresa}|${user.toUpperCase()}`;
  if (!clientCache.has(key)) {
    clientCache.set(
      key,
      createSaePlusClient({ baseUrl, empresa, user, password, ...overrides })
    );
  }
  return clientCache.get(key);
}

/**
 * Clears module-level cached SaePlus clients (used in unit tests).
 */
export function resetSaePlusClients() {
  clientCache.clear();
}
