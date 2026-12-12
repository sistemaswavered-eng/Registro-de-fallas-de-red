self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
    }
  }

  const title = String(payload?.title || 'NOC Wave');
  const body = String(payload?.body || 'Tienes una nueva notificación del NOC');
  const tag = payload?.tag ? String(payload.tag) : undefined;
  const data = payload?.data && typeof payload.data === 'object' ? payload.data : {};

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body,
        tag,
        data,
        renotify: false,
      }),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientsList) => {
          for (const client of clientsList) {
            client.postMessage({ type: 'NOC_PUSH_RECEIVED', data });
          }
        })
        .catch(() => {}),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data =
    event.notification?.data && typeof event.notification.data === 'object'
      ? event.notification.data
      : {};
  const targetUrl = String(data.url || './');

  event.waitUntil(
    (async () => {
      const clientsList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clientsList) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({ type: 'NOC_PUSH_CLICK', data });
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl);
      }
    })()
  );
});
