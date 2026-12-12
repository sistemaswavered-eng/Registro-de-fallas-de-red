import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  NOC_ALLOWED_GROUPS,
  NOC_EXCLUDED_GROUPS,
  NOC_OBSERVATION_KEYWORDS,
  computeNocOrderStats,
  extractNocFilterOptions,
  filterNocOrders,
  filterNocScopedOrders,
  formatNocOrderSummary,
  isNocRelevantOrder,
  sortNocOrdersNewestFirst,
} from '../js/domain/nocOrders.js';

const SAMPLE_ORDERS = [
  {
    idOrden: 'ORD1',
    nroOrden: 'WM18778',
    nroContrato: 'WM001867',
    cliente: 'Abonado Alpha',
    statusOrden: 'CREADA',
    tipoOrden: 'ORDEN DE SERVICIOS',
    detalleTipoOrden: 'SOPORTE L2',
    fechaOrden: '11/12/2026',
    fechaCompromiso: '11/12/2026',
    observacion: 'Internet lento en sector Raúl Leoni',
    franquicia: 'WAVE MGTA',
    ciudad: 'PORLAMAR',
    sector: 'RAÚL LEONI',
    grupoTrabajo: 'CUADRILLA 1',
    razon: '',
    tiempoAtencion: '24 horas',
    tiempoTranscurrido: '4 horas',
    sla: 'warning',
    slaLabel: 'Por vencer',
    hasRejections: false,
  },
  {
    idOrden: 'ORD2',
    nroOrden: 'WM18790',
    nroContrato: 'WM015594',
    cliente: 'Abonado Beta',
    statusOrden: 'CREADA',
    tipoOrden: 'ORDEN DE RECLAMOS WAVE',
    detalleTipoOrden: 'LOS ROJO',
    fechaOrden: '10/12/2026',
    fechaCompromiso: '10/12/2026',
    observacion: 'Potencia óptica degradada',
    franquicia: 'WAVE CPNO',
    ciudad: 'CARUPANO',
    sector: 'CENTRO',
    grupoTrabajo: '',
    razon: 'FIBRA ATENUADA',
    tiempoAtencion: '12 horas',
    tiempoTranscurrido: '30 horas',
    sla: 'danger',
    slaLabel: 'Vencida',
    hasRejections: true,
  },
  {
    idOrden: 'ORD3',
    nroOrden: 'WM18801',
    nroContrato: 'WM020001',
    cliente: 'Abonado Gamma',
    statusOrden: 'CREADA',
    tipoOrden: 'ORDEN MIGRACION WAVE',
    detalleTipoOrden: 'CAMBIO PLAN',
    fechaOrden: '11/12/2026',
    fechaCompromiso: '12/12/2026',
    observacion: 'Programada para mañana',
    franquicia: 'WAVE MGTA',
    ciudad: 'PAMPATAR',
    sector: 'COSTA AZUL',
    grupoTrabajo: 'CUADRILLA 2',
    razon: '',
    tiempoAtencion: '48 horas',
    tiempoTranscurrido: '1 hora',
    sla: 'ok',
    slaLabel: 'Con tiempo',
    hasRejections: false,
  },
];

describe('nocOrders domain helpers', () => {
  it('computeNocOrderStats counts total and each SLA bucket accurately', () => {
    assert.deepEqual(computeNocOrderStats(SAMPLE_ORDERS), {
      total: 3,
      ok: 1,
      warning: 1,
      danger: 1,
      unknown: 0,
    });

    assert.deepEqual(computeNocOrderStats([{ sla: 'weird' }]), {
      total: 1,
      ok: 0,
      warning: 0,
      danger: 0,
      unknown: 1,
    });
  });

  it('extractNocFilterOptions deduplicates, ignores empty strings, and sorts Spanish alphabetically', () => {
    const opts = extractNocFilterOptions([
      ...SAMPLE_ORDERS,
      { franquicia: '', tipoOrden: '  ' },
    ]);
    assert.deepEqual(opts, {
      franquicias: ['WAVE CPNO', 'WAVE MGTA'],
      tipos: ['ORDEN DE RECLAMOS WAVE', 'ORDEN DE SERVICIOS', 'ORDEN MIGRACION WAVE'],
    });
  });

  it('filterNocOrders filters by sla, franquicia, tipo, and accent-/case-insensitive query', () => {
    assert.equal(filterNocOrders(SAMPLE_ORDERS, { sla: 'danger' }).length, 1);
    assert.equal(filterNocOrders(SAMPLE_ORDERS, { franquicia: 'WAVE MGTA' }).length, 2);
    assert.equal(
      filterNocOrders(SAMPLE_ORDERS, { tipo: 'ORDEN MIGRACION WAVE' })[0].nroOrden,
      'WM18801'
    );

    const accentMatch = filterNocOrders(SAMPLE_ORDERS, { query: 'raul leoni' });
    assert.equal(accentMatch.length, 1);
    assert.equal(accentMatch[0].nroOrden, 'WM18778');

    const reasonMatch = filterNocOrders(SAMPLE_ORDERS, { query: 'fibra atenuada' });
    assert.equal(reasonMatch.length, 1);
    assert.equal(reasonMatch[0].nroOrden, 'WM18790');
  });

  it('formatNocOrderSummary formats plain text summary without HTML', () => {
    const text = formatNocOrderSummary(SAMPLE_ORDERS[0]);
    assert.match(text, /WM18778/);
    assert.match(text, /WM001867/);
    assert.match(text, /Por vencer/);
    assert.match(text, /ORDEN DE SERVICIOS/);
    assert.match(text, /WAVE MGTA/);
    assert.match(text, /Internet lento en sector Raúl Leoni/);
    assert.equal(text.includes('<'), false);
  });

  it('exposes allowed/excluded NOC groups and observation keywords and filters scoped orders strictly', () => {
    assert.deepEqual(NOC_ALLOWED_GROUPS, [
      'Revisiones NOC',
      'Soporte nivel 1',
      'Soporte nivel 2',
    ]);
    assert.deepEqual(NOC_EXCLUDED_GROUPS, [
      'Operaciones',
      'Soporte NOC',
    ]);
    assert.deepEqual(NOC_OBSERVATION_KEYWORDS, [
      'SOPORTE L1 Y L2 (NOC)',
    ]);

    const allowedCases = [
      { idOrden: 'G1', grupoTrabajo: 'Revisiones NOC', observacion: '' },
      { idOrden: 'G2', grupoTrabajo: '  AG. - soporte nivel 1 ', observacion: '' },
      { idOrden: 'G3', grupoTrabajo: 'SOPORTE NIVEL 2', observacion: '' },
      { idOrden: 'O1', grupoTrabajo: '', observacion: 'SOPORTE L1 Y L2 (NOC): INTERNET LENTO' },
      { idOrden: 'O2', grupoTrabajo: '', observacion: 'sOpOrTe   l1 y l2 (noc) revisar' },
      { idOrden: 'O3', grupoTrabajo: 'CUADRILLA 1', observacion: 'SOPORTE L1 Y L2 (NOC): apoyo remoto' },
    ];

    const excludedCases = [
      { idOrden: 'E1', grupoTrabajo: 'OPERACIONES', observacion: 'SOPORTE L1 Y L2 (NOC): INTERNET LENTO' },
      { idOrden: 'E2', grupoTrabajo: 'AG. - OPERACIONES', observacion: 'SOPORTE L1 Y L2 (NOC)' },
      { idOrden: 'E3', grupoTrabajo: '', observacion: 'Caso escalado a Soporte NOC por atenuación' },
      { idOrden: 'E4', grupoTrabajo: 'Soporte NOC', observacion: 'SOPORTE L1 Y L2 (NOC)' },
      { idOrden: 'E5', grupoTrabajo: 'Revisiones NOC', observacion: 'Derivado a Soporte NOC' },
      { idOrden: 'E6', grupoTrabajo: 'Soporte nivel 1', observacion: '', detalleTipoOrden: 'SOPORTE NOC' },
      { idOrden: 'E7', grupoTrabajo: 'Soporte nivel 10', observacion: 'Sin palabras clave' },
      { idOrden: 'E8', grupoTrabajo: 'OPERACIONES', observacion: 'Visita técnica domiciliaria' },
      { idOrden: 'E9', grupoTrabajo: '', observacion: '' },
    ];

    for (const c of allowedCases) {
      assert.equal(isNocRelevantOrder(c), true, `Expected allowed: ${c.idOrden}`);
    }
    for (const c of excludedCases) {
      assert.equal(isNocRelevantOrder(c), false, `Expected excluded: ${c.idOrden}`);
    }

    const scoped = filterNocScopedOrders([...allowedCases, ...excludedCases]);
    assert.deepEqual(
      scoped.map((o) => o.idOrden),
      ['G1', 'G2', 'G3', 'O1', 'O2', 'O3']
    );
  });

  it('sortNocOrdersNewestFirst orders newest fechaOrden, smallest tiempoTranscurrido, and highest nroOrden first without mutating input', () => {
    const input = [
      { idOrden: 'OLD', nroOrden: 'WM18120', fechaOrden: '10/12/2026', tiempoTranscurrido: '24 horas' },
      { idOrden: 'MISSING', nroOrden: '', fechaOrden: '', tiempoTranscurrido: '' },
      { idOrden: 'H4', nroOrden: 'WM18778', fechaOrden: '11/12/2026', tiempoTranscurrido: '4 horas' },
      { idOrden: 'M5', nroOrden: 'WM19005', fechaOrden: '11/12/2026', tiempoTranscurrido: '5 min' },
      { idOrden: 'H0_LOW', nroOrden: 'WM18994', fechaOrden: '11/12/2026', tiempoTranscurrido: '0 horas' },
      { idOrden: 'H0_HIGH', nroOrden: 'WM19023', fechaOrden: '11/12/2026', tiempoTranscurrido: '0 horas' },
      { idOrden: 'H1', nroOrden: 'WM18978', fechaOrden: '11/12/2026', tiempoTranscurrido: '1 hora' },
    ];
    const snapshot = input.map((o) => o.idOrden);

    const sorted = sortNocOrdersNewestFirst(input);
    assert.deepEqual(input.map((o) => o.idOrden), snapshot);
    assert.deepEqual(
      sorted.map((o) => o.idOrden),
      ['H0_HIGH', 'H0_LOW', 'M5', 'H1', 'H4', 'OLD', 'MISSING']
    );
  });
});
