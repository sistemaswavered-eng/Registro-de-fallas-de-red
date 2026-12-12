<?php
declare(strict_types=1);

/**
 * Read-only HTTP adapter for SaePlus (Operaciones -> Órdenes Técnicas -> Asignar/Imprimir Orden).
 */
final class SaePlusClient
{
    private const DEFAULT_BASE_URL = 'https://fibextelecom.saeplus.com';
    private const DEFAULT_EMPRESA = 'wave';
    private const DEFAULT_TIMEOUT_SECONDS = 20;
    private const DEFAULT_MAX_LENGTH = 500;

    /** @var array<string, array{code: string, label: string}> */
    private const SLA_COLOR_MAP = [
        '#A9D86E' => ['code' => 'ok', 'label' => 'Con tiempo'],
        '#FCB322' => ['code' => 'warning', 'label' => 'Por vencer'],
        '#FF6C60' => ['code' => 'danger', 'label' => 'Vencida'],
    ];

    /**
     * @return array{code: string, label: string}
     */
    public static function parseSlaFromColor(mixed $colorHtml): array
    {
        $raw = is_scalar($colorHtml) ? trim((string) $colorHtml) : '';
        if ($raw === '') {
            return ['code' => 'unknown', 'label' => 'Sin indicador'];
        }
        if (preg_match('/color\s*:\s*(#[0-9a-f]{6})\b/i', $raw, $matches) !== 1) {
            return ['code' => 'unknown', 'label' => 'Sin indicador'];
        }
        $hex = strtoupper($matches[1]);
        return self::SLA_COLOR_MAP[$hex] ?? ['code' => 'unknown', 'label' => 'Sin indicador'];
    }

    /**
     * @param array<string, mixed> $raw
     * @return array<string, mixed>
     */
    public static function normalizeOrder(array $raw): array
    {
        $sla = self::parseSlaFromColor($raw['color'] ?? null);
        $clean = static function (string $key) use ($raw): string {
            $val = $raw[$key] ?? '';
            return is_scalar($val) ? trim((string) $val) : '';
        };

        return [
            'idOrden' => $clean('id_orden'),
            'nroOrden' => $clean('nro_orden'),
            'nroContrato' => $clean('nro_contrato'),
            'cliente' => $clean('cliente'),
            'statusOrden' => $clean('status_orden'),
            'tipoOrden' => $clean('nombre_tipo_orden'),
            'detalleTipoOrden' => $clean('nombre_det_orden'),
            'fechaOrden' => $clean('fecha_orden'),
            'fechaCompromiso' => $clean('fecha_compromiso'),
            'observacion' => $clean('detalle_orden'),
            'franquicia' => $clean('nombre_franq'),
            'ciudad' => $clean('nombre_ciudad'),
            'sector' => $clean('nombre_sector'),
            'grupoTrabajo' => $clean('nombre_grupo'),
            'razon' => $clean('nombre_razon'),
            'tiempoAtencion' => $clean('tiempo_atencion'),
            'tiempoTranscurrido' => $clean('tiempo_transcurrido'),
            'sla' => $sla['code'],
            'slaLabel' => $sla['label'],
            'hasRejections' => strtolower($clean('histrech')) === 't',
        ];
    }

    /**
     * Fetches the read-only Asignar/Imprimir Orden list from SaePlus.
     *
     * @param array<string, mixed> $config
     * @return array{
     *   orders: array<int, array<string, mixed>>,
     *   totalCount: int,
     *   returnedCount: int,
     *   truncated: bool,
     *   fetchedAt: string,
     *   fromCache: bool
     * }
     */
    public static function fetchAsignarImprimirOrdenes(array $config, bool $forceRefresh = false): array
    {
        unset($forceRefresh);

        $baseUrl = rtrim(trim((string) ($config['sae_base_url'] ?? self::DEFAULT_BASE_URL)), '/');
        if ($baseUrl === '') {
            $baseUrl = self::DEFAULT_BASE_URL;
        }
        $empresa = trim((string) ($config['sae_empresa'] ?? self::DEFAULT_EMPRESA));
        if ($empresa === '') {
            $empresa = self::DEFAULT_EMPRESA;
        }
        $user = trim((string) ($config['sae_user'] ?? ''));
        $password = (string) ($config['sae_password'] ?? '');

        if ($user === '' || $password === '') {
            throw new HttpException(
                503,
                'Credenciales de SaePlus no configuradas en el servidor',
                'SAE_NOT_CONFIGURED'
            );
        }

        if (!function_exists('curl_init')) {
            throw new HttpException(
                500,
                'La extensión cURL de PHP es obligatoria para consultar SaePlus',
                'SAE_CURL_UNAVAILABLE'
            );
        }

        $ch = curl_init();
        if ($ch === false) {
            throw new HttpException(500, 'No se pudo inicializar el cliente HTTP', 'SAE_UPSTREAM_ERROR');
        }

        $cookies = [];
        $loggedIn = false;

        $request = static function (string $path, string $method = 'GET', array $form = []) use ($ch, $baseUrl, &$cookies): string {
            $headers = ['Referer: ' . $baseUrl . '/'];
            if ($cookies !== []) {
                $pairs = [];
                foreach ($cookies as $k => $v) {
                    $pairs[] = $k . '=' . $v;
                }
                $headers[] = 'Cookie: ' . implode('; ', $pairs);
            }

            curl_reset($ch);
            curl_setopt_array($ch, [
                CURLOPT_URL => $baseUrl . $path,
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_TIMEOUT => self::DEFAULT_TIMEOUT_SECONDS,
                CURLOPT_CONNECTTIMEOUT => 10,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_HEADERFUNCTION => static function ($curl, string $headerLine) use (&$cookies): int {
                    unset($curl);
                    if (stripos($headerLine, 'Set-Cookie:') === 0) {
                        $raw = trim(substr($headerLine, strlen('Set-Cookie:')));
                        $parts = explode(';', $raw, 2);
                        $pair = $parts[0] ?? '';
                        $eqPos = strpos($pair, '=');
                        if ($eqPos !== false) {
                            $name = trim(substr($pair, 0, $eqPos));
                            $value = trim(substr($pair, $eqPos + 1));
                            if ($name !== '') {
                                $cookies[$name] = $value;
                            }
                        }
                    }
                    return strlen($headerLine);
                },
            ]);

            if ($method === 'POST') {
                $headers[] = 'Content-Type: application/x-www-form-urlencoded; charset=UTF-8';
                $headers[] = 'X-Requested-With: XMLHttpRequest';
                if (isset($cookies['XSRF-TOKEN'])) {
                    $headers[] = 'X-CSRF-Token: ' . $cookies['XSRF-TOKEN'];
                }
                curl_setopt($ch, CURLOPT_POST, true);
                curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($form));
            }

            curl_setopt($ch, CURLOPT_HTTPHEADER, $headers);
            $result = curl_exec($ch);
            if ($result === false) {
                $errno = curl_errno($ch);
                if ($errno === CURLE_OPERATION_TIMEDOUT) {
                    throw new HttpException(504, 'Tiempo de espera agotado al consultar SaePlus', 'SAE_UPSTREAM_ERROR');
                }
                throw new HttpException(502, 'Error de conexión con SaePlus', 'SAE_UPSTREAM_ERROR');
            }

            $statusCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            if ($statusCode < 200 || $statusCode >= 300) {
                throw new HttpException(502, 'SaePlus no está disponible en este momento', 'SAE_UPSTREAM_ERROR');
            }

            return (string) $result;
        };

        $decodeJson = static function (string $raw): array {
            try {
                $decoded = json_decode($raw, true, 512, JSON_THROW_ON_ERROR);
            } catch (JsonException) {
                throw new HttpException(502, 'SaePlus devolvió una respuesta inesperada', 'SAE_CONTRACT_ERROR');
            }
            if (!is_array($decoded)) {
                throw new HttpException(502, 'SaePlus devolvió una respuesta inesperada', 'SAE_CONTRACT_ERROR');
            }
            return $decoded;
        };

        try {
            $request('/', 'GET');
            if (empty($cookies['PHPSESSID'])) {
                throw new HttpException(502, 'SaePlus no devolvió cookie de sesión', 'SAE_CONTRACT_ERROR');
            }
            $request('/Seguridad/cargador.php', 'POST', [
                'data[accion]' => 'cargar_formulario',
                'data[form]' => 'login',
            ]);

            $md5Pass = md5($password);
            $sha1Md5Pass = sha1($md5Pass);

            $loginPayload = json_encode([[
                'clase' => 'Seguridad',
                'accion' => 'iniciar_sesion',
                'datos' => [
                    'login' => strtoupper($user),
                    'remember_usuario' => 'NO',
                    'remember_password' => 'NO',
                    'empresa' => $empresa,
                    'pass_key' => $sha1Md5Pass,
                    'v_key' => '',
                    'hab_dos_pasos' => false,
                    'code_pass' => '',
                    'key_to_sms' => $md5Pass,
                    'pass_key2' => '',
                    'csrf_token' => $cookies['XSRF-TOKEN'] ?? '',
                ],
            ]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            $loginRes = $decodeJson($request('/controlador.php', 'POST', [
                'parametros' => $loginPayload === false ? '[]' : $loginPayload,
            ]));

            if (empty($loginRes['success']) || empty($cookies['id_dispositivo'])) {
                throw new HttpException(
                    502,
                    'No se pudo autenticar en SaePlus con las credenciales configuradas',
                    'SAE_AUTH_ERROR'
                );
            }
            $loggedIn = true;

            $camposPayload = json_encode([[
                'clase' => 'ordenes_tecnicos',
                'accion' => 'cargar_campos_listado',
                'datos' => ['reporte' => 'ASIGNAR_IMPRIMIR_ORDEN'],
            ]], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            $camposRes = $decodeJson($request('/controlador.php', 'POST', [
                'parametros' => $camposPayload === false ? '[]' : $camposPayload,
            ]));

            if (empty($camposRes['success']) || !is_array($camposRes['retorno'] ?? null)) {
                throw new HttpException(502, 'Error al consultar columnas de SaePlus', 'SAE_CONTRACT_ERROR');
            }

            $datosTablaC = [];
            foreach ($camposRes['retorno'] as $col) {
                if (!is_array($col)) {
                    continue;
                }
                if (($col['mostrar'] ?? '') === 't' && !empty($col['data'])) {
                    $entry = [
                        'data' => (string) $col['data'],
                        'sql' => $col['sql'] ?? '',
                    ];
                    if (isset($col['tabla_campo']) || isset($col['tabla'])) {
                        $entry['tabla'] = $col['tabla_campo'] ?? $col['tabla'];
                    }
                    $datosTablaC[] = $entry;
                }
            }

            $dtPayload = json_encode([
                'clase' => 'ordenes_tecnicos',
                'accion' => 'LitsdoAsiganrImprimirOrden_new',
                'tipo_fecha' => 'ORDEN',
                'desde' => '',
                'hasta' => '',
                'id_tipo_orden' => '',
                'id_det_orden' => '',
                'id_gt' => '',
                'id_franq' => '',
                'id_ciudad' => '',
                'id_sector' => '',
                'observacion' => '',
                'nro_orden' => '',
                'id_contrato' => '',
                'datos_tabla_c' => $datosTablaC,
                'draw' => 1,
                'start' => 0,
                'length' => self::DEFAULT_MAX_LENGTH,
                'search' => ['value' => '', 'regex' => false],
                'order' => [],
                'columns' => [],
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            $dtRes = $decodeJson($request('/controlador_datatable.php', 'POST', [
                'datos' => $dtPayload === false ? '{}' : $dtPayload,
            ]));

            $hasDatatableError =
                (($dtRes['success'] ?? true) === false) ||
                (($dtRes['retorno'] ?? null) === false) ||
                (isset($dtRes['error']) && is_string($dtRes['error']) && trim($dtRes['error']) !== '');

            if ($hasDatatableError || !isset($dtRes['data']) || !is_array($dtRes['data'])) {
                throw new HttpException(502, 'SaePlus devolvió un listado inválido de órdenes', 'SAE_CONTRACT_ERROR');
            }

            $orders = [];
            foreach ($dtRes['data'] as $row) {
                if (is_array($row)) {
                    $orders[] = self::normalizeOrder($row);
                }
            }

            $returnedCount = count($orders);
            $rawTotal = (int) ($dtRes['recordsTotal'] ?? 0);
            $rawFiltered = (int) ($dtRes['recordsFiltered'] ?? 0);
            $totalCount = max($returnedCount, $rawTotal, $rawFiltered);

            return [
                'orders' => $orders,
                'totalCount' => $totalCount,
                'returnedCount' => $returnedCount,
                'truncated' => $totalCount > $returnedCount,
                'fetchedAt' => gmdate('c'),
                'fromCache' => false,
            ];
        } finally {
            if ($loggedIn) {
                try {
                    $logoutPayload = json_encode([[
                        'clase' => 'Seguridad',
                        'accion' => 'destruir_sesion',
                        'datos' => new stdClass(),
                    ]]);
                    if ($logoutPayload !== false) {
                        $request('/controlador.php', 'POST', ['parametros' => $logoutPayload]);
                    }
                } catch (Throwable) {
                    // Best-effort session cleanup
                }
            }
            curl_close($ch);
        }
    }
}
