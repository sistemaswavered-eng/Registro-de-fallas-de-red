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
