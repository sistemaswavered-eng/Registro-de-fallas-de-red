import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSearchText,
  matchesOltSearch,
  joinOltSelection,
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
});
