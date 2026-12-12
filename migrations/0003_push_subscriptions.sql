-- Suscripciones Web Push y estado de órdenes SAE notificadas

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT DEFAULT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS push_noc_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  seen_ids_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);
