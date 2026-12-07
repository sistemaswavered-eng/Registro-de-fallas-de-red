import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { requestNextEventId, resolveNewEventId } from '../js/services/api.js';

describe('api atomic ID reservation', () => {
  it('requests next_id appending query separator properly and parses valid JSON response', async () => {
    const requestedUrls = [];
    const mockFetch = async (url) => {
      requestedUrls.push(url);
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, corr: '0000276', id: 'EV-I-0000276' }),
      };
    };

    const res1 = await requestNextEventId('https://script.google.com/macros/s/ABC/exec', mockFetch);
    assert.deepEqual(res1, { corr: '0000276', id: 'EV-I-0000276' });
    assert.match(requestedUrls[0], /\?action=next_id&t=\d+$/);

    const res2 = await requestNextEventId('https://script.google.com/macros/s/ABC/exec?env=prod', mockFetch);
    assert.deepEqual(res2, { corr: '0000276', id: 'EV-I-0000276' });
    assert.match(requestedUrls[1], /&action=next_id&t=\d+$/);
  });

  it('zero-pads numeric corr when server returns unpadded correlativo', async () => {
    const mockFetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, corr: 276 }),
    });

    const res = await requestNextEventId('https://example.com/exec', mockFetch);
    assert.deepEqual(res, { corr: '0000276', id: 'EV-I-0000276' });
  });

  it('rejects legacy array payloads and HTTP error statuses', async () => {
    await assert.rejects(
      () =>
        requestNextEventId('https://example.com/exec', async () => ({
          ok: true,
          status: 200,
          json: async () => [{ id: 'EV-I-0000001' }],
        })),
      /Invalid atomic ID payload/
    );

    await assert.rejects(
      () =>
        requestNextEventId('https://example.com/exec', async () => ({
          ok: false,
          status: 500,
        })),
      /HTTP 500/
    );
  });

  it('prefers atomicUrl over feedUrl when configured and marks atomic: true', async () => {
    const calledWith = [];
    const result = await resolveNewEventId({
      atomicUrl: 'https://atomic.example/exec',
      feedUrl: 'https://feed.example/exec',
      rows: [{ id: 'EV-I-0000275' }],
      requestIdFn: async (url) => {
        calledWith.push(url);
        return { corr: '0000278', id: 'EV-I-0000278' };
      },
    });

    assert.deepEqual(calledWith, ['https://atomic.example/exec']);
    assert.deepEqual(result, { corr: '0000278', id: 'EV-I-0000278', atomic: true });
  });

  it('falls back safely to getNextCorrelativo(rows) on network error or legacy array response', async () => {
    const rows = [{ id: 'EV-I-0000275' }, { id: 'EV-A-0000251' }];

    const fromNetworkError = await resolveNewEventId({
      feedUrl: 'https://feed.example/exec',
      rows,
      requestIdFn: async () => {
        throw new Error('Network error');
      },
    });
    assert.deepEqual(fromNetworkError, { corr: '0000276', id: 'EV-I-0000276', atomic: false });

    const fromLegacyArray = await resolveNewEventId({
      feedUrl: 'https://feed.example/exec',
      rows,
      requestIdFn: (url) =>
        requestNextEventId(url, async () => ({
          ok: true,
          status: 200,
          json: async () => [],
        })),
    });
    assert.deepEqual(fromLegacyArray, { corr: '0000276', id: 'EV-I-0000276', atomic: false });
  });
});
