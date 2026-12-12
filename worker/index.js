import { handleApiRequest } from './router.js';
import { getSaePlusClient } from './saePlusClient.js';

export default {
  async fetch(request, env, _ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env);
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

    const task = saeClient.keepAlive().catch((err) => {
      console.error(
        JSON.stringify({
          level: 'error',
          scope: 'saeplus',
          action: 'scheduled.keepAlive',
          code: err?.code || 'KEEPALIVE_ERROR',
          error: err instanceof Error ? err.message : String(err),
        })
      );
    });

    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(task);
    } else {
      await task;
    }
  },
};
