import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSearchText,
  matchesOltSearch,
  joinOltSelection,
  classifyEquipmentGroup,
  groupEquipments,
} from '../js/domain/olt.js';

describe('olt domain helpers', () => {
  it('normalizes search text ignoring case, accents and extra spaces', () => {
    assert.equal(normalizeSearchText('  MARIÑO   Bluesky '), 'marino bluesky');
    assert.equal(normalizeSearchText(null), '');
  });

  it('matches OLT names with simple search across accents and partial words', () => {
    assert.equal(matchesOltSearch('207 - OLT-HUAWEI-MARIÑO-BLUESKY(Wave)', 'marino'), true);
    assert.equal(matchesOltSearch('HUB-CARUPANO', 'carupano hub'), true);
    assert.equal(matchesOltSearch('HUB-CARUPANO', 'zona3'), false);
    assert.equal(matchesOltSearch('HUB-CARUPANO', ''), true);
  });

  it('joins checked OLTs and non-empty unique extras with " / "', () => {
    assert.equal(
      joinOltSelection(['HUB-A'], [' Nodo X ', '', 'HUB-A', 'Nodo X', 'Nodo Y']),
      'HUB-A / Nodo X / Nodo Y'
    );
    assert.equal(joinOltSelection([], ['', '  ']), '');
  });

  it('classifies equipment names dynamically into canonical OLT/HUB groups', () => {
    assert.equal(classifyEquipmentGroup('HUB-ATAMO-CORPOELEC'), 'HUBS');
    assert.equal(classifyEquipmentGroup('5261-HUB-VISTA-HERMOSA'), 'HUBS');
    assert.equal(classifyEquipmentGroup('202 - OLT-HUAWEI-CARUPANO(Wavered)'), 'OLT HUAWEI');
    assert.equal(classifyEquipmentGroup('OLT2-N5BDPZ-ZONA3'), 'OLT ZONAS');
    assert.equal(classifyEquipmentGroup('Hub VSol - Boca de Pozo'), 'HUB VSOL');
    assert.equal(classifyEquipmentGroup('Nodo Riomar'), 'SERVICIOS DE ANTENA');
    assert.equal(classifyEquipmentGroup('Equipo Nuevo X'), 'OTROS');
  });

  it('groups MySQL catalog equipments without duplicates and respects fallbackGroups when empty', () => {
    const grouped = groupEquipments([
      { id: 30, descripcion: 'Nodo Riomar' },
      { id: 1, descripcion: '202 - OLT-HUAWEI-CARUPANO(Wavered)' },
      { id: 14, descripcion: 'HUB-ATAMO-CORPOELEC' },
      { id: 9, descripcion: 'OLT2-N5BDPZ-ZONA3' },
      { id: 24, descripcion: 'Hub VSol - Boca de Pozo' },
      '  HUB-ATAMO-CORPOELEC  ',
      'Equipo Nuevo X',
      '   ',
      null,
    ]);

    assert.deepEqual(Object.keys(grouped), [
      'HUBS',
      'OLT HUAWEI',
      'OLT ZONAS',
      'HUB VSOL',
      'SERVICIOS DE ANTENA',
      'OTROS',
    ]);
    assert.deepEqual(grouped.HUBS, ['HUB-ATAMO-CORPOELEC']);
    assert.deepEqual(grouped['OLT HUAWEI'], ['202 - OLT-HUAWEI-CARUPANO(Wavered)']);
    assert.deepEqual(grouped['OLT ZONAS'], ['OLT2-N5BDPZ-ZONA3']);
    assert.deepEqual(grouped['HUB VSOL'], ['Hub VSol - Boca de Pozo']);
    assert.deepEqual(grouped['SERVICIOS DE ANTENA'], ['Nodo Riomar']);
    assert.deepEqual(grouped.OTROS, ['Equipo Nuevo X']);

    const fallback = {
      HUBS: ['HUB-CARUPANO'],
      'OLT HUAWEI': ['202 - OLT-HUAWEI-CARUPANO(Wavered)'],
    };
    const fromFallback = groupEquipments([], fallback);
    assert.deepEqual(fromFallback, fallback);
    fromFallback.HUBS.push('MUTATED');
    assert.deepEqual(fallback.HUBS, ['HUB-CARUPANO']);

    assert.deepEqual(groupEquipments(['  ', null]), {});
  });
});
