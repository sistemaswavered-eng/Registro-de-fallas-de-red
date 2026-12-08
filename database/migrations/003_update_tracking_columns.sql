-- Migración opcional 003: columnas de seguimiento para actualizaciones en registros
-- Compatible con MariaDB 10.4+ (XAMPP)

SET NAMES utf8mb4;

ALTER TABLE `registros`
  ADD COLUMN IF NOT EXISTS `fecha_actualizacion` TIMESTAMP NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS `observacion_actualizacion` TEXT DEFAULT NULL;
