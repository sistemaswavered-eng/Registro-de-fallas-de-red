import { getNextCorrelativo } from '../domain/records.js';

/**
 * Fetches the remote Google Apps Script JSON feed with cache disabled.
 */
export async function fetchFeed(feedUrl) {
  const separator = feedUrl.includes('?') ? '&' : '?';
  const response = await fetch(`${feedUrl}${separator}t=${Date.now()}`, {
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await response.json();
  if (!Array.isArray(data)) {
    throw new Error('Invalid feed payload');
  }
  return data;
}

/**
 * Requests an atomically reserved next correlativo / INICIO event ID from Google Apps Script.
 */
export async function requestNextEventId(
  endpointUrl,
  fetchImpl = globalThis.fetch
) {
  const separator = endpointUrl.includes('?') ? '&' : '?';
  const response = await fetchImpl(
    `${endpointUrl}${separator}action=next_id&t=${Date.now()}`,
    { cache: 'no-store' }
  );
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await response.json();
  if (!data || Array.isArray(data) || data.corr === undefined || data.corr === null) {
    throw new Error('Invalid atomic ID payload');
  }
  const rawNum = parseInt(String(data.corr), 10);
  if (Number.isNaN(rawNum) || rawNum <= 0) {
    throw new Error('Invalid atomic ID payload');
  }
  const corr = String(rawNum).padStart(7, '0');
  const id = data.id || `EV-I-${corr}`;
  return { corr, id };
}

/**
 * Resolves a new INICIO event ID using the atomic endpoint (atomicUrl || feedUrl),
 * falling back to a fresh feed lookup before using cached rows.
 */
export async function resolveNewEventId({
  atomicUrl = '',
  feedUrl = '',
  rows = [],
  requestIdFn = requestNextEventId,
  fetchFeedFn = null,
} = {}) {
  const endpoint = (atomicUrl || feedUrl || '').trim();
  if (endpoint) {
    try {
      const reserved = await requestIdFn(endpoint);
      if (reserved && reserved.corr) {
        return {
          corr: reserved.corr,
          id: reserved.id || `EV-I-${reserved.corr}`,
          atomic: true,
        };
      }
    } catch {
      // Fallback to fresh feed or local correlativo when offline or legacy endpoint returns full feed
    }
  }

  let effectiveRows = Array.isArray(rows) ? rows : [];
  let freshFeedFailed = false;
  if (typeof fetchFeedFn === 'function' && (feedUrl || '').trim()) {
    try {
      const freshRows = await fetchFeedFn(feedUrl.trim());
      if (Array.isArray(freshRows)) {
        effectiveRows = [...effectiveRows, ...freshRows];
      }
    } catch {
      freshFeedFailed = true;
    }
  }

  if (freshFeedFailed && effectiveRows.length === 0) {
    throw new Error('Sin conexión para generar un ID seguro');
  }

  const fallbackCorr = getNextCorrelativo(effectiveRows);
  return {
    corr: fallbackCorr,
    id: `EV-I-${fallbackCorr}`,
    atomic: false,
  };
}

/**
 * Posts an event or report payload to the Google Apps Script endpoint.
 * Attempts a CORS POST first to read server-reassigned IDs, falling back to no-cors if blocked.
 */
export async function sendEventPayload(
  feedUrl,
  payload,
  fetchImpl = globalThis.fetch
) {
  const body = new URLSearchParams(payload);
  try {
    const response = await fetchImpl(feedUrl, {
      method: 'POST',
      body,
    });
    if (response && response.ok) {
      try {
        const data = await response.json();
        if (data && typeof data === 'object' && !Array.isArray(data)) {
          return {
            confirmed: true,
            ok: data.ok !== false,
            id: data.id || payload.id || '',
            corr: data.corr || '',
            reassigned: Boolean(data.reassigned),
            deduplicated: Boolean(data.deduplicated),
          };
        }
      } catch {
        // Non-JSON 2xx response
      }
      return {
        confirmed: true,
        ok: true,
        id: payload.id || '',
        corr: '',
        reassigned: false,
        deduplicated: false,
      };
    }
  } catch {
    try {
      await fetchImpl(feedUrl, {
        method: 'POST',
        mode: 'no-cors',
        body,
      });
    } catch {
      // Network errors during no-cors POST are tolerated; local state remains intact
    }
  }

  return {
    confirmed: false,
    ok: false,
    id: payload.id || '',
    corr: '',
    reassigned: false,
    deduplicated: false,
  };
}
