import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireBackgroundKeepAliveLock,
  createBackgroundInterval,
  syncAppBadgeAndTitle,
} from '../js/services/backgroundKeepAlive.js';

describe('backgroundKeepAlive service', () => {
  it('uses a Dedicated Web Worker interval when supported and cleans up on stop()', () => {
    const createdBlobs = [];
    const createdUrls = [];
    const revokedUrls = [];
    const workers = [];
    let tickCount = 0;

    class MockBlob {
      constructor(parts, opts) {
        this.parts = parts;
        this.opts = opts;
        createdBlobs.push(this);
      }
    }

    class MockWorker {
      constructor(url) {
        this.url = url;
        this.listeners = new Map();
        this.posted = [];
        this.terminated = false;
        workers.push(this);
      }
      addEventListener(type, fn) {
        this.listeners.set(type, fn);
      }
      postMessage(msg) {
        this.posted.push(msg);
      }
      terminate() {
        this.terminated = true;
      }
      emitTick() {
        this.listeners.get('message')?.({ data: 'tick' });
      }
    }

    const handle = createBackgroundInterval(
      () => {
        tickCount += 1;
      },
      8000,
      {
        Worker: MockWorker,
        Blob: MockBlob,
        URL: {
          createObjectURL: (blob) => {
            const url = `blob:mock-${createdUrls.length + 1}`;
            createdUrls.push({ url, blob });
            return url;
          },
          revokeObjectURL: (url) => {
            revokedUrls.push(url);
          },
        },
      }
    );

    assert.equal(handle.mode, 'worker');
    assert.equal(createdBlobs.length, 1);
    assert.match(createdBlobs[0].parts[0], /8000/);
    assert.equal(workers.length, 1);

    workers[0].emitTick();
    workers[0].emitTick();
    assert.equal(tickCount, 2);

    handle.stop();
    assert.deepEqual(workers[0].posted, ['stop']);
    assert.equal(workers[0].terminated, true);
    assert.deepEqual(revokedUrls, ['blob:mock-1']);
  });

  it('falls back to setInterval when Worker is unavailable or throws', () => {
    const intervals = [];
    const cleared = [];
    let ticks = 0;

    const env = {
      Worker: class FailingWorker {
        constructor() {
          throw new Error('CSP blocked blob worker');
        }
      },
      Blob: class MockBlob {},
      URL: {
        createObjectURL: () => 'blob:fail',
        revokeObjectURL: () => {},
      },
      setInterval: (fn, ms) => {
        const id = intervals.length + 1;
        intervals.push({ id, fn, ms });
        return id;
      },
      clearInterval: (id) => {
        cleared.push(id);
      },
    };

    const handle = createBackgroundInterval(() => {
      ticks += 1;
    }, 5000, env);

    assert.equal(handle.mode, 'interval');
    assert.equal(intervals.length, 1);
    assert.equal(intervals[0].ms, 5000);
    intervals[0].fn();
    assert.equal(ticks, 1);

    handle.stop();
    assert.deepEqual(cleared, [1]);
  });

  it('acquires a Web Lock until release() and degrades gracefully when unsupported', async () => {
    const noopLock = acquireBackgroundKeepAliveLock({ navigator: {} });
    assert.equal(noopLock.active, false);
    noopLock.release();

    let lockResolved = false;
    let requestedName = '';
    const lock = acquireBackgroundKeepAliveLock({
      navigator: {
        locks: {
          request: async (name, cb) => {
            requestedName = name;
            await cb();
            lockResolved = true;
          },
        },
      },
    });

    assert.equal(lock.active, true);
    assert.match(requestedName, /^registro-noc-keepalive-/);
    assert.equal(lockResolved, false);

    lock.release();
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(lockResolved, true);
  });

  it('updates document.title and App Badge count accurately', () => {
    const doc = { title: 'Registro-NOC' };
    const badgeCalls = [];
    const nav = {
      setAppBadge: async (n) => badgeCalls.push(['set', n]),
      clearAppBadge: async () => badgeCalls.push(['clear']),
    };

    syncAppBadgeAndTitle(3, { doc, nav });
    assert.equal(doc.title, '(3) Registro-NOC');
    assert.deepEqual(badgeCalls[0], ['set', 3]);

    syncAppBadgeAndTitle(0, { doc, nav });
    assert.equal(doc.title, 'Registro-NOC');
    assert.deepEqual(badgeCalls[1], ['clear']);
  });
});
