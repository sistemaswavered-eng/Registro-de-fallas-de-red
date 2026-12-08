-- Migración opcional 002: equipos adicionales de OLT_GROUPS ausentes en el volcado base
-- Idempotente mediante UNIQUE KEY (descripcion) en equipo_hub_olt

SET NAMES utf8mb4;

START TRANSACTION;

INSERT IGNORE INTO `equipo_hub_olt` (`descripcion`) VALUES
  ('HUB-ATAMO-ARISMENDI'),
  ('267 - OLT-HUAWEI-MARIÑO-BLUESKY-II(Wave)'),
  ('271 - OLT-HUAWEI-CARUPANO-II Wave'),
  ('OLT4-Z2-VENETUR'),
  ('OLT6-ZONA1'),
  ('OLT1-N5BDPZ-ZONA3'),
  ('OLT2-R3-ZONA1'),
  ('OLT2-R2-ZONA1-MGTA'),
  ('OLT4-N4BDR-ZONA3'),
  ('Hub VSol - La Isleta'),
  ('Nodo Garden'),
  ('Nodo La sierra'),
  ('Nodo Las Guevaras'),
  ('Nodo Venetur'),
  ('Nodo Las Olas'),
  ('Nodo Lomas del Encanto'),
  ('Nodo Alaqua');

COMMIT;
