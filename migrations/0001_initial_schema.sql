-- Esquema inicial de Registro-NOC para Cloudflare D1 (SQLite)

CREATE TABLE IF NOT EXISTS analistas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  nivel TEXT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS equipo_hub_olt (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  descripcion TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS tipos_de_fallas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  descripcion TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS registros (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  id_evento TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('INICIO', 'ACTUALIZACION', 'FINALIZACION')),
  analista_id INTEGER DEFAULT NULL REFERENCES analistas(id) ON DELETE SET NULL ON UPDATE CASCADE,
  fecha_inicio TEXT NOT NULL,
  hora_inicio TEXT NOT NULL,
  hora_accion TEXT DEFAULT NULL,
  fecha_accion TEXT DEFAULT NULL,
  tipo_falla_id INTEGER DEFAULT NULL REFERENCES tipos_de_fallas(id) ON DELETE SET NULL ON UPDATE CASCADE,
  equipo_id INTEGER DEFAULT NULL REFERENCES equipo_hub_olt(id) ON DELETE SET NULL ON UPDATE CASCADE,
  origen TEXT DEFAULT NULL,
  tarjeta TEXT DEFAULT NULL,
  pon TEXT DEFAULT NULL,
  caja_nap TEXT DEFAULT NULL,
  coordenadas TEXT DEFAULT NULL,
  usuarios INTEGER DEFAULT NULL,
  ticket TEXT DEFAULT NULL,
  tiempo_afectacion TEXT DEFAULT NULL,
  observacion TEXT DEFAULT NULL,
  acciones TEXT DEFAULT NULL,
  created_at TEXT DEFAULT NULL,
  client_uid TEXT DEFAULT NULL,
  fecha_actualizacion TEXT DEFAULT NULL,
  observacion_actualizacion TEXT DEFAULT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_registros_client_uid
  ON registros(client_uid) WHERE client_uid IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_registros_id_evento ON registros(id_evento);
CREATE INDEX IF NOT EXISTS idx_registros_fecha_estado ON registros(fecha_inicio, estado);
CREATE INDEX IF NOT EXISTS idx_registros_analista ON registros(analista_id);
CREATE INDEX IF NOT EXISTS idx_registros_tipo_falla ON registros(tipo_falla_id);
CREATE INDEX IF NOT EXISTS idx_registros_equipo ON registros(equipo_id);

CREATE TABLE IF NOT EXISTS correlativo_secuencia (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  last_corr INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS cierres_jornada (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  turno TEXT NOT NULL,
  fecha TEXT NOT NULL,
  fecha_iso TEXT NOT NULL DEFAULT '',
  hora TEXT NOT NULL,
  analista_id INTEGER DEFAULT NULL REFERENCES analistas(id) ON DELETE SET NULL ON UPDATE CASCADE,
  analista_nombre TEXT DEFAULT NULL,
  proveedor TEXT NOT NULL DEFAULT '',
  antenas TEXT NOT NULL DEFAULT '',
  adicional TEXT NOT NULL DEFAULT '',
  eventos_json TEXT NOT NULL DEFAULT '[]',
  resumen_json TEXT NOT NULL DEFAULT '{}',
  mensaje_completo TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cierres_fecha_iso ON cierres_jornada(fecha_iso);
CREATE INDEX IF NOT EXISTS idx_cierres_created_at ON cierres_jornada(created_at);
CREATE INDEX IF NOT EXISTS idx_cierres_analista ON cierres_jornada(analista_id);
