-- Migración opcional 001: columnas adicionales en registros, índices y tablas auxiliares
-- Compatible con MariaDB 10.4+ (XAMPP) y MySQL 8.0+

SET NAMES utf8mb4;

-- 1. Ampliación de la tabla registros (aditiva, sin alterar datos existentes)
ALTER TABLE `registros`
  ADD COLUMN `fecha_accion` DATE DEFAULT NULL AFTER `hora_accion`,
  ADD COLUMN `acciones` TEXT DEFAULT NULL AFTER `observacion`,
  ADD COLUMN `created_at` DATETIME DEFAULT NULL,
  ADD COLUMN `client_uid` VARCHAR(64) DEFAULT NULL,
  MODIFY COLUMN `coordenadas` TEXT DEFAULT NULL,
  ADD UNIQUE KEY `uq_registros_client_uid` (`client_uid`),
  ADD KEY `idx_registros_id_evento` (`id_evento`),
  ADD KEY `idx_registros_fecha_estado` (`fecha_inicio`, `estado`);

-- Mantener NULL en filas históricas existentes y aplicar CURRENT_TIMESTAMP solo a inserciones directas futuras
ALTER TABLE `registros`
  MODIFY COLUMN `created_at` DATETIME NULL DEFAULT CURRENT_TIMESTAMP;

-- 2. Tabla de cierres de jornada
CREATE TABLE IF NOT EXISTS `cierres_jornada` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `turno` VARCHAR(30) NOT NULL,
  `fecha` VARCHAR(20) NOT NULL,
  `hora` VARCHAR(20) NOT NULL,
  `analista_id` INT DEFAULT NULL,
  `analista_nombre` VARCHAR(100) DEFAULT NULL,
  `mensaje_completo` LONGTEXT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_cierres_fecha` (`fecha`),
  KEY `fk_cierres_analista` (`analista_id`),
  CONSTRAINT `fk_cierres_analista`
    FOREIGN KEY (`analista_id`) REFERENCES `analistas` (`id`)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Secuencia atómica de correlativos e inicialización desde registros existentes
CREATE TABLE IF NOT EXISTS `correlativo_secuencia` (
  `id` TINYINT NOT NULL,
  `last_corr` INT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

START TRANSACTION;

INSERT INTO `correlativo_secuencia` (`id`, `last_corr`)
SELECT 1, COALESCE(MAX(CAST(SUBSTRING_INDEX(`id_evento`, '-', -1) AS UNSIGNED)), 0)
FROM `registros`
ON DUPLICATE KEY UPDATE `last_corr` = GREATEST(`last_corr`, VALUES(`last_corr`));

COMMIT;
