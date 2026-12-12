/**
 * Utilities for keeping background browser tabs responsive (unthrottled Web Worker
 * interval timers, Web Locks tab-freeze prevention, and title/badge updates).
 */

function resolveGlobal(envOverrides, key) {
  if (envOverrides && Object.prototype.hasOwnProperty.call(envOverrides, key)) {
    return envOverrides[key];
  }
  return globalThis[key];
}

/**
 * Runs `callback` on an interval backed by a Dedicated Web Worker when available,
 * avoiding aggressive background-tab timer throttling in browsers, and falling back
 * to standard `setInterval` when Workers are unsupported.
 */
export function createBackgroundInterval(callback, intervalMs, envOverrides = {}) {
  const safeMs = Math.max(100, Number(intervalMs) || 1000);
  const WorkerCtor = resolveGlobal(envOverrides, 'Worker');
  const BlobCtor = resolveGlobal(envOverrides, 'Blob');
  const UrlApi = resolveGlobal(envOverrides, 'URL');
  const setIntervalFn = resolveGlobal(envOverrides, 'setInterval') || setInterval;
  const clearIntervalFn = resolveGlobal(envOverrides, 'clearInterval') || clearInterval;

  if (
    typeof WorkerCtor === 'function' &&
    typeof BlobCtor === 'function' &&
    typeof UrlApi?.createObjectURL === 'function'
  ) {
    let blobUrl = '';
    try {
      const workerCode = `const id = setInterval(() => self.postMessage('tick'), ${safeMs}); self.onmessage = (e) => { if (e.data === 'stop') { clearInterval(id); self.close(); } };`;
      const blob = new BlobCtor([workerCode], { type: 'application/javascript' });
      blobUrl = UrlApi.createObjectURL(blob);
      const worker = new WorkerCtor(blobUrl);
      const onMessage = () => {
        callback();
      };
      if (typeof worker.addEventListener === 'function') {
        worker.addEventListener('message', onMessage);
      } else {
        worker.onmessage = onMessage;
      }

      return {
        mode: 'worker',
        stop() {
          try {
            worker.postMessage?.('stop');
          } catch {
            // ignore postMessage errors during teardown
          }
          try {
            worker.terminate?.();
          } catch {
            // ignore terminate errors
          }
          if (blobUrl && typeof UrlApi?.revokeObjectURL === 'function') {
            try {
              UrlApi.revokeObjectURL(blobUrl);
            } catch {
              // ignore revoke errors
            }
            blobUrl = '';
          }
        },
      };
    } catch {
      if (blobUrl && typeof UrlApi?.revokeObjectURL === 'function') {
        try {
          UrlApi.revokeObjectURL(blobUrl);
        } catch {
          // ignore
        }
      }
    }
  }

  const timerId = setIntervalFn(callback, safeMs);
  return {
    mode: 'interval',
    stop() {
      clearIntervalFn(timerId);
    },
  };
}

/**
 * Acquires a per-tab Web Lock to signal browsers (Memory Saver / Page Lifecycle)
 * not to freeze or discard the active background tab while open.
 */
export function acquireBackgroundKeepAliveLock(envOverrides = {}) {
  const nav = resolveGlobal(envOverrides, 'navigator');
  const locks = nav?.locks;
  if (!locks || typeof locks.request !== 'function') {
    return {
      active: false,
      release() {},
    };
  }

  let releaseFn = null;
  let released = false;
  const uid =
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
  const lockName = `registro-noc-keepalive-${uid}`;

  try {
    const reqPromise = locks.request(
      lockName,
      () =>
        new Promise((resolve) => {
          if (released) {
            resolve();
          } else {
            releaseFn = resolve;
          }
        })
    );
    if (reqPromise && typeof reqPromise.catch === 'function') {
      reqPromise.catch(() => {});
    }
  } catch {
    return {
      active: false,
      release() {},
    };
  }

  return {
    active: true,
    release() {
      if (released) return;
      released = true;
      if (typeof releaseFn === 'function') {
        releaseFn();
        releaseFn = null;
      }
    },
  };
}

/**
 * Updates the browser tab title and App Badge API count to surface unread
 * background notifications.
 */
export function syncAppBadgeAndTitle(
  unreadCount,
  {
    baseTitle = 'Registro-NOC',
    doc = globalThis.document,
    nav = globalThis.navigator,
  } = {}
) {
  const count = Math.max(0, Number(unreadCount) || 0);
  if (doc) {
    doc.title = count > 0 ? `(${count}) ${baseTitle}` : baseTitle;
  }

  if (nav) {
    try {
      if (count > 0 && typeof nav.setAppBadge === 'function') {
        Promise.resolve(nav.setAppBadge(count)).catch(() => {});
      } else if (count === 0 && typeof nav.clearAppBadge === 'function') {
        Promise.resolve(nav.clearAppBadge()).catch(() => {});
      }
    } catch {
      // Ignore unsupported/blocked App Badge API errors
    }
  }
}
