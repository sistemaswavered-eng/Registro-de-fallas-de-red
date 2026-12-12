import { handleApiRequest } from './router.js';
import { processNewNocOrdersForPush } from './pushRepository.js';
import { getSaePlusClient } from './saePlusClient.js';
import { getVapidConfig } from './webPush.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env, ctx);
    }

    if (env?.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },

  async scheduled(_controller, env, ctx) {
    const saeClient =
      env?.SAE_CLIENT && typeof env.SAE_CLIENT.keepAlive === 'function'
        ? env.SAE_CLIENT
        : getSaePlusClient(env);

    const task = (async () => {
      try {
        await saeClient.keepAlive();
      } catch (err) {
        console.error(
          JSON.stringify({
            level: 'error',
            scope: 'saeplus',
            action: 'scheduled.keepAlive',
            code: err?.code || 'KEEPALIVE_ERROR',
            error: err instanceof Error ? err.message : String(err),
          })
        );
      }

      const pushActive =
        typeof env?.PUSH_SENDER === 'function' || getVapidConfig(env).configured;
      if (
        env?.DB &&
        pushActive &&
        typeof saeClient.fetchAsignarImprimirOrdenes === 'function'
      ) {
        try {
          const res = await saeClient.fetchAsignarImprimirOrdenes({ forceRefresh: true });
          await processNewNocOrdersForPush(env.DB, env, res?.orders || []);
        } catch (err) {
          console.error(
            JSON.stringify({
              level: 'error',
              scope: 'saeplus',
              action: 'scheduled.pushSync',
              code: err?.code || 'PUSH_SYNC_ERROR',
              error: err instanceof Error ? err.message : String(err),
            })
          );
        }
      }
    })();

    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(task);
    } else {
      await task;
    }
  },
};
