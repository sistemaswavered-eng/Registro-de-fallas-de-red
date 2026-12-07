export default {
  worker: {
    name: 'noc-wave-fallas',
    compatibilityDate: '2026-12-07',
    assets: {
      htmlHandling: 'auto-trailing-slash',
      notFoundHandling: 'none',
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
};
