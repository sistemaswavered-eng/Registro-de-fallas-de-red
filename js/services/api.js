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
 * Resolves a new INICIO event ID using the atomic endpoint (atomicUrl || feedUrl)
 * with a safe local fallback when offline or against legacy endpoints.
 */
export async function resolveNewEventId({
  atomicUrl = '',
  feedUrl = '',
  rows = [],
  requestIdFn = requestNextEventId,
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
      // Fallback to local correlativo when offline or legacy endpoint returns full feed
    }
  }
  const fallbackCorr = getNextCorrelativo(rows);
  return {
    corr: fallbackCorr,
    id: `EV-I-${fallbackCorr}`,
    atomic: false,
  };
}

/**
 * Posts an event or report payload to the Google Apps Script endpoint.
 */
export async function sendEventPayload(feedUrl, payload) {
  try {
    await fetch(feedUrl, {
      method: 'POST',
      mode: 'no-cors',
      body: new URLSearchParams(payload),
    });
  } catch {
    // Network errors during no-cors POST are tolerated; local state remains intact
  }
}
