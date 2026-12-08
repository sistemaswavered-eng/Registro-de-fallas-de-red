-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 08-12-2026 a las 15:38:55
-- Versión del servidor: 10.4.32-MariaDB
-- Versión de PHP: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `registros_noc`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `analistas`
--

CREATE TABLE `analistas` (
  `id` int(11) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `nivel` varchar(50) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `analistas`
--

INSERT INTO `analistas` (`id`, `nombre`, `nivel`) VALUES
(1, 'Adaylouise Marin', '2'),
(2, 'Andres Rodriguez', '2'),
(3, 'David Moro', '2'),
(4, 'Diego Indriago', '1'),
(5, 'Kailyn Carrión', '1'),
(6, 'Leonardo Hernandez', '1'),
(7, 'Lucia Silva', '1'),
(8, 'Moises Gómez', '1'),
(9, 'Oscar Ramirez', '2'),
(10, 'Valentina Noriega', '1'),
(11, 'Verónica Cardona', '1'),
(12, 'Wuilmer Pulgar', '1'),
(13, 'Juan Valerio', '2'),
(14, 'Yunay Carreño', '2');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `equipo_hub_olt`
--

CREATE TABLE `equipo_hub_olt` (
  `id` int(11) NOT NULL,
  `descripcion` varchar(150) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `equipo_hub_olt`
--

INSERT INTO `equipo_hub_olt` (`id`, `descripcion`) VALUES
(1, '202 - OLT-HUAWEI-CARUPANO(Wavered)'),
(2, '207 - OLT-HUAWEI-MARIÑO-BLUESKY(Wave)'),
(3, '208 - OLT-HUAWEI-ANTOLIN-VISTA-HERMOSA(Wave)'),
(4, '233 - OLT-HUAWEI-MGTA-ARISMENDI(Wave)'),
(5, '257 - OLT-HUAWEI-GARCIA-VILLAROSA(Wave)'),
(33, '270 - OLT-HUAWEI-MARGARITA-TUBORES(W'),
(13, '5261-HUB-VISTA-HERMOSA'),
(24, 'Hub VSol - Boca de Pozo'),
(25, 'Hub VSol - Boca del Rio'),
(14, 'HUB-ATAMO-CORPOELEC'),
(15, 'HUB-BLUESKY'),
(16, 'HUB-CARUPANO'),
(17, 'HUB-CARUPANO-CORPOELEC'),
(18, 'HUB-PUNTA-DE-PIEDRA-CORPOELEC'),
(19, 'HUB-PUNTA-DE-PIEDRAS'),
(20, 'HUB-VILLA-ROSA'),
(21, 'HUB-VILLA-ROSA-CORPOELEC'),
(22, 'HUB-VISTA-HERMOSA-CORPOELEC'),
(23, 'HUB-VISTA-HERMOSA-CORPOELEC / 5261-HUB-VISTA-HERMOSA'),
(26, 'Nodo Casa Alta'),
(27, 'Nodo Espartacus'),
(28, 'Nodo Genoves'),
(29, 'Nodo Pinamar'),
(30, 'Nodo Riomar'),
(31, 'Nodo Spartasuits'),
(32, 'Nodo Villamar'),
(6, 'OLT1-N5BDPZ-ZONA3 / OLT2-N5BDPZ-ZONA3'),
(7, 'OLT1-N9-R1-ZONA3-MGTA'),
(8, 'OLT1-R3-ZONA1'),
(9, 'OLT2-N5BDPZ-ZONA3'),
(10, 'OLT3-N4BDR-ZONA3'),
(11, 'OLT3-N4BDR-ZONA3 / OLT5-N4BDR-ZONA3 / OLT4-N4BDR-ZONA3'),
(12, 'OLT5-N4BDR-ZONA3');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `registros`
--

CREATE TABLE `registros` (
  `id` int(11) NOT NULL,
  `id_evento` varchar(30) NOT NULL,
  `estado` enum('INICIO','ACTUALIZACION','FINALIZACION') NOT NULL,
  `analista_id` int(11) DEFAULT NULL,
  `fecha_inicio` date NOT NULL,
  `hora_inicio` time NOT NULL,
  `hora_accion` time DEFAULT NULL,
  `tipo_falla_id` int(11) DEFAULT NULL,
  `equipo_id` int(11) DEFAULT NULL,
  `origen` varchar(100) DEFAULT NULL,
  `tarjeta` varchar(50) DEFAULT NULL,
  `pon` varchar(50) DEFAULT NULL,
  `caja_nap` text DEFAULT NULL,
  `coordenadas` varchar(100) DEFAULT NULL,
  `usuarios` int(11) DEFAULT NULL,
  `ticket` varchar(50) DEFAULT NULL,
  `tiempo_afectacion` varchar(50) DEFAULT NULL,
  `observacion` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `registros`
--

INSERT INTO `registros` (`id`, `id_evento`, `estado`, `analista_id`, `fecha_inicio`, `hora_inicio`, `hora_accion`, `tipo_falla_id`, `equipo_id`, `origen`, `tarjeta`, `pon`, `caja_nap`, `coordenadas`, `usuarios`, `ticket`, `tiempo_afectacion`, `observacion`) VALUES
(1, 'EV-I-0000137', 'INICIO', 12, '2026-11-18', '09:19:00', NULL, 4, 14, NULL, '', 'prueba 0', 'prueba 0', 'prueba 0', 22, 'prueba 0', NULL, 'prueba 0'),
(2, 'EV-A-0000137', 'ACTUALIZACION', 12, '2026-11-18', '09:19:00', '11:22:00', 4, 14, NULL, 'prueba 0', 'prueba 0', 'prueba 0', 'prueba 0', 22, 'prueba 0', '2 horas 3 minutos', 'prueba 1'),
(3, 'EV-F-0000137', 'FINALIZACION', 12, '2026-11-18', '09:19:00', '11:22:00', 4, 14, NULL, 'prueba 0', 'prueba 0', 'prueba 0', 'prueba 0', 22, 'prueba 0', '2 horas 3 minutos', 'fin prueba'),
(4, 'EV-F-0000131', 'FINALIZACION', 11, '2026-11-17', '11:38:00', '13:35:00', 5, 3, NULL, '2', '3', 'H2T2P3N2 | NAP-469 (C.UPC 1*16)', '11.124760, -63.862604', 5, 'WM3535', '1 día 1 hora 57 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(5, 'EV-F-0000130', 'FINALIZACION', 11, '2026-11-17', '11:11:00', '13:38:00', 6, 7, NULL, NULL, '5', 'Z3N901P5N1 - Z3N901P5N3 - Z3N901P5N5', '10.9205927301, -63.8879045785', 18, 'WM3529', '1 día 2 horas 27 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(6, 'EV-A-0000138', 'FINALIZACION', 12, '2026-11-17', '11:11:00', '13:40:00', 6, 7, NULL, NULL, '5', 'Z3N901P5N1 - Z3N901P5N3 - Z3N901P5N5', '10.9205927301, -63.8879045785', 18, 'WM3529', '1 día 2 horas 29 minutos', 'PF NEW'),
(7, 'EV-I-0000139', 'INICIO', 11, '2026-11-18', '14:22:00', NULL, 6, 33, NULL, '2', '9', 'H6T2P9N8 | EL GUAMACHE (C.UCP 1*16)', '10.895721389046287, -64.06759636591055', 3, 'WM3737', NULL, 'Se presenta falla Loss en la zona El Guamache\nWM014864 - IDAKNYS LUISANGELY DEL VALLE MARVAL RODRIGUEZ\nWM015110 - HUMBERT JESUS REQUENA MENDEZ\nWM015044 - AGUSMARYS DEL VALLE MARVAL LEON'),
(8, 'EV-F-0000139', 'FINALIZACION', 11, '2026-11-18', '14:22:00', '14:42:00', 6, 33, NULL, '2', '9', 'H6T2P9N8 | EL GUAMACHE (C.UCP 1*16)', '10.895721389046287, -64.06759636591055', 3, 'WM3737', '20 minutos', 'Servicio restablecido, abonados con servicios'),
(9, 'EV-I-0000140', 'INICIO', 7, '2026-11-18', '18:41:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica'),
(10, 'EV-F-0000140', 'FINALIZACION', 7, '2026-11-18', '23:08:00', '18:53:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Error: Fecha final menor a la inicial', 'Solventado'),
(11, 'EV-I-0000141', 'INICIO', 14, '2026-11-18', '19:30:00', NULL, 8, 9, NULL, NULL, '3', NULL, NULL, 66, 'WM3800', NULL, 'Se verifica usuarios asociados al PON 3 en falla loss.'),
(12, 'EV-A-0000141', 'ACTUALIZACION', 3, '2026-11-18', '23:57:00', '08:11:00', 8, 9, NULL, NULL, '3', NULL, NULL, 66, 'WM3800', '8 horas 14 minutos', 'Se continúa presentando falla los en el PON 3.'),
(13, 'EV-A-0000141', 'ACTUALIZACION', 3, '2026-11-18', '04:24:00', '09:08:00', 8, 9, NULL, NULL, '3', NULL, NULL, 66, 'WM3800', '1 día 4 horas 44 minutos', 'Se continúa presentando falla los en el PON 3. \nZona: EL MANGLILLO'),
(14, 'EV-I-0000146', 'INICIO', 12, '2026-11-19', '09:16:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla electrica en el HUB.'),
(15, 'EV-F-0000146', 'FINALIZACION', 12, '2026-11-19', '09:16:00', '09:47:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '31 minutos', 'Se solventó la falla electrica en el HUB.'),
(16, 'EV-A-0000141', 'ACTUALIZACION', 11, '2026-11-18', '23:57:00', '11:00:00', 8, 9, NULL, NULL, '3', NULL, NULL, 66, 'WM3800', '11 horas 3 minutos', 'Se mantiene avería en la OLT2-N5BDPZ-ZONA3 - El Manglillo'),
(17, 'EV-F-0000141', 'FINALIZACION', 9, '2026-11-18', '23:57:00', '13:24:00', 8, 9, NULL, NULL, '3', NULL, NULL, 66, 'WM3800', '13 horas 27 minutos', 'Se verifica PON ONLINE, se observan tres abonados afectados: \nWM014562-Francys-Marin (offline)\nWM014600-Keila-Cedeno (offline)\nWM011473-Anelmarys Del Valle Bellorin (perdio credenciales)\n\nSe requiere informacion de acciones implementadas en campo (evidencia fotografica)'),
(18, 'EV-I-0000147', 'INICIO', 9, '2026-11-19', '13:30:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo respaldo electrico'),
(19, 'EV-F-0000143', 'FINALIZACION', 12, '2026-11-19', '13:43:00', '13:42:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Error: Fecha final menor a la inicial', 'error'),
(20, 'EV-A-0000147', 'ACTUALIZACION', 12, '2026-11-19', '13:30:00', '14:35:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 15 minutos', 'Se mantiene falla electrica en el hub'),
(21, 'EV-F-0000147', 'FINALIZACION', 12, '2026-11-19', '13:30:00', '15:04:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 34 minutos', 'Se restableció el servicio electrico en el hub.'),
(22, 'EV-I-0000148', 'INICIO', 11, '2026-11-20', '08:30:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla eléctrica en el HUB'),
(23, 'EV-F-0000148', 'FINALIZACION', 11, '2026-11-20', '08:30:00', '08:36:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '6 minutos', 'Se restablece servicio eléctrico'),
(24, 'EV-I-0000149', 'INICIO', 11, '2026-11-20', '08:37:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla eléctrica en el HUB'),
(25, 'EV-F-0000149', 'FINALIZACION', 11, '2026-11-20', '08:37:00', '09:28:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '51 minutos', 'Se restablece servicio eléctrico en el HUB'),
(26, 'EV-I-0000150', 'INICIO', 9, '2026-11-20', '12:55:00', NULL, 4, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica en la zona del Hub Boca de pozo\nLaborando bajo respaldo eléctrico'),
(27, 'EV-I-0000151', 'INICIO', NULL, '2026-11-20', '13:28:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla de fluido eléctrico en la zona donde se ubica el HUB. Generador con 90% de reserva de combustible'),
(28, 'EV-I-0000152', 'INICIO', 9, '2026-11-20', '13:28:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo respaldo eléctrico'),
(29, 'EV-F-0000152', 'FINALIZACION', 9, '2026-11-20', '13:28:00', '13:31:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 minutos', 'restablecido servicio eléctrico'),
(30, 'EV-F-0000151', 'FINALIZACION', NULL, '2026-11-20', '13:28:00', '13:47:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '19 minutos', 'Se restableció el fluido eléctrico en la zona'),
(31, 'EV-I-0000153', 'INICIO', 9, '2026-11-20', '13:57:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, 1219, NULL, NULL, 'OLT OFFLINE'),
(32, 'EV-I-0000154', 'INICIO', 1, '2026-11-20', '14:04:00', NULL, 8, 2, NULL, '14', '13', 'H1T14P13N4 | NAP Entrada La Comarca, H1T14P13N7 | NAP C.LOS ALTOS DE LA COMARCA, H1T14P13N5 | NAP C. Altos de La Comarca, H1T14P13N6 | NAP C. Juan Pablo III, H4T4P7N8 | LA COMARCA', '10.9852096527, -63.8647190084, 10.9858901363, -63.8633019212, 10.9868969339, -63.8631555642, 10.9852', 18, 'WM4051', NULL, 'Se presenta afectación general, por favor verificar la zona'),
(33, 'EV-F-0000153', 'FINALIZACION', 9, '2026-11-20', '13:57:00', '14:26:00', 1, 6, NULL, NULL, NULL, NULL, NULL, 1219, NULL, '29 minutos', 'Restablecido servicio eléctrico en la zona: Boca de Pozo'),
(34, 'EV-F-0000150', 'FINALIZACION', 9, '2026-11-20', '12:55:00', '14:27:00', 4, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 32 minutos', 'restablecido servicio electrico'),
(35, 'EV-F-0000154', 'FINALIZACION', 1, '2026-11-20', '14:04:00', '14:47:00', 8, 2, NULL, '14', '13', 'H1T14P13N4 | NAP Entrada La Comarca, H1T14P13N7 | NAP C.LOS ALTOS DE LA COMARCA, H1T14P13N5 | NAP C. Altos de La Comarca, H1T14P13N6 | NAP C. Juan Pablo III, H4T4P7N8 | LA COMARCA', '10.9852096527, -63.8647190084, 10.9858901363, -63.8633019212, 10.9868969339, -63.8631555642, 10.9852', 18, 'WM4051', '43 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(36, 'EV-F-0000154', 'FINALIZACION', 1, '2026-11-20', '14:04:00', '16:34:00', 8, 2, NULL, '14', '13', 'H1T14P13N4 | NAP Entrada La Comarca, H1T14P13N7 | NAP C.LOS ALTOS DE LA COMARCA, H1T14P13N5 | NAP C. Altos de La Comarca, H1T14P13N6 | NAP C. Juan Pablo III, H4T4P7N8 | LA COMARCA', '10.9852096527, -63.8647190084, 10.9858901363, -63.8633019212, 10.9868969339, -63.8631555642, 10.9852', 18, 'WM4051', '2 horas 30 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(37, 'EV-I-0000155', 'INICIO', 10, '2026-11-20', '16:36:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB'),
(38, 'EV-A-0000155', 'ACTUALIZACION', 8, '2026-11-20', '16:36:00', '17:40:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '1 hora 4 minutos', 'Persiste afectacion electrica.'),
(39, 'EV-I-0000156', 'INICIO', 12, '2026-11-20', '18:35:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla electrica en el HUB.'),
(40, 'EV-A-0000155', 'ACTUALIZACION', 8, '2026-11-20', '16:36:00', '18:52:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '2 horas 16 minutos', 'Persiste afectacion electrica.'),
(41, 'EV-A-0000156', 'ACTUALIZACION', 12, '2026-11-20', '18:35:00', '19:38:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 3 minutos', 'Se mantiene afectación electrica en el HUB.'),
(42, 'EV-A-0000155', 'ACTUALIZACION', 8, '2026-11-20', '16:36:00', '19:40:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '3 horas 4 minutos', 'Persiste afectacion electrica'),
(43, 'EV-I-0000157', 'INICIO', 12, '2026-11-20', '18:35:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Posible falla eléctrica.'),
(44, 'EV-F-0000157', 'FINALIZACION', 12, '2026-11-20', '18:35:00', '20:24:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 49 minutos', 'Restituido el servicio eléctrico en el nodo.'),
(45, 'EV-A-0000155', 'ACTUALIZACION', 8, '2026-11-20', '16:36:00', '20:40:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '4 horas 4 minutos', 'Persiste falla eléctrica en el sector.'),
(46, 'EV-A-0000156', 'ACTUALIZACION', 12, '2026-11-20', '18:35:00', '20:42:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 7 minutos', 'Se mantiene afectación electrica en el hub.'),
(47, 'EV-A-0000155', 'ACTUALIZACION', 8, '2026-11-20', '16:36:00', '21:06:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '4 horas 30 minutos', 'Persiste falla eléctrica en el sector (CORPOELEC).'),
(48, 'EV-F-0000155', 'FINALIZACION', 8, '2026-11-20', '16:36:00', '21:52:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '5 horas 16 minutos', 'Restablecido el suministro de energía eléctrica (CORPOELEC) en el HUB Vista Hermosa.'),
(49, 'EV-A-0000156', 'ACTUALIZACION', 12, '2026-11-20', '18:35:00', '22:29:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 54 minutos', 'Se mantiene afectación electrica en el hub.'),
(50, 'EV-A-0000156', 'ACTUALIZACION', 12, '2026-11-20', '18:35:00', '23:39:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '5 horas 4 minutos', 'Se mantiene afectación electrica en el hub.'),
(51, 'EV-I-0000158', 'INICIO', 14, '2026-11-21', '23:43:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(52, 'EV-F-0000158', 'FINALIZACION', 14, '2026-11-21', '23:43:00', '23:54:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '11 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(53, 'EV-I-0000159', 'INICIO', 14, '2026-11-20', '23:47:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(54, 'EV-F-0000159', 'FINALIZACION', 14, '2026-11-20', '23:47:00', '01:24:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 37 minutos', 'Se restableció afectación eléctrica'),
(55, 'EV-F-0000156', 'FINALIZACION', 12, '2026-11-20', '18:35:00', '01:25:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 horas 50 minutos', 'Se restablece el servicio eléctrico'),
(56, 'EV-I-0000160', 'INICIO', 11, '2026-11-21', '10:29:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla eléctrica en el HUB'),
(57, 'EV-I-0000161', 'INICIO', 10, '2026-11-21', '10:22:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB.'),
(58, 'EV-A-0000160', 'ACTUALIZACION', 11, '2026-11-21', '10:29:00', '11:54:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '1 hora 25 minutos', 'Se mantiene falla eléctrica'),
(59, 'EV-F-0000161', 'FINALIZACION', 10, '2026-11-21', '10:22:00', '11:54:00', 4, 17, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '1 hora 32 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(60, 'EV-I-0000162', 'INICIO', 9, '2026-11-21', '23:45:00', NULL, 2, 4, NULL, '5', '5', 'H4T5P5N9 | NAP 9 Santa Isabel - Calle El Datil  y  H4T5P5N1 | NAP 10 Santa Isabel', '11.0477758521, -63.8651547971    y   11.0484186665, -63.8653304981', 3, 'WM4185', NULL, 'Reportado Cable caido por paso de camion'),
(61, 'EV-F-0000162', 'FINALIZACION', 9, '2026-11-21', '23:45:00', '12:29:00', 2, 4, NULL, '5', '5', 'H4T5P5N9 | NAP 9 Santa Isabel - Calle El Datil  y  H4T5P5N1 | NAP 10 Santa Isabel', '11.0477758521, -63.8651547971    y   11.0484186665, -63.8653304981', 3, 'WM4185', 'Error: Fecha final menor a la inicial', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(62, 'EV-F-0000160', 'FINALIZACION', 11, '2026-11-21', '10:29:00', '12:41:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '2 horas 12 minutos', 'El HUB se observa nuevamente Online'),
(63, 'EV-I-0000163', 'INICIO', 10, '2026-11-21', '13:18:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB.'),
(64, 'EV-A-0000163', 'ACTUALIZACION', 10, '2026-11-21', '13:18:00', '14:46:00', 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '1 hora 28 minutos', 'Periste falla eléctrica en el HUB.'),
(65, 'EV-F-0000163', 'FINALIZACION', 10, '2026-11-21', '13:18:00', '15:20:00', 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '2 horas 2 minutos', 'Se restablece servicio eléctrico en el HUB.'),
(66, 'EV-I-0000164', 'INICIO', 7, '2026-11-21', '18:49:00', NULL, 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica'),
(67, 'EV-F-0000164', 'FINALIZACION', 14, '2026-11-21', '18:49:00', '19:36:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '47 minutos', 'Se restablece el servicio eléctrico'),
(68, 'EV-I-0000165', 'INICIO', 7, '2026-11-22', '19:30:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica'),
(69, 'EV-A-0000165', 'ACTUALIZACION', 2, '2026-11-22', '19:30:00', '20:37:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 7 minutos', 'Se continúa sin servicio eléctrico.'),
(70, 'EV-F-0000165', 'FINALIZACION', 7, '2026-11-22', '19:30:00', '21:32:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 2 minutos', 'Persiste falla eléctrica'),
(71, 'EV-I-0000166', 'INICIO', 7, '2026-11-23', '19:30:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica'),
(72, 'EV-A-0000166', 'ACTUALIZACION', 7, '2026-11-23', '19:30:00', '23:02:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 32 minutos', 'Persiste falla eléctrica'),
(73, 'EV-F-0000165', 'FINALIZACION', 2, '2026-11-22', '19:30:00', '23:15:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 45 minutos', 'Se restablece servicio eléctrico.'),
(74, 'EV-I-0000167', 'INICIO', 1, '2026-11-23', '10:47:00', NULL, 3, 32, NULL, '0', '0', '0', '0', 0, '0', NULL, 'Se presenta afectación eléctrica (Pinamar)'),
(75, 'EV-F-0000167', 'FINALIZACION', 1, '2026-11-23', '10:47:00', '11:08:00', 3, 32, NULL, '0', '0', '0', '0', 0, '0', '21 minutos', 'Se restablece afectación eléctrica (Pinamar)'),
(76, 'EV-I-0000168', 'INICIO', 4, '2026-11-23', '15:16:00', NULL, 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica en la zona'),
(77, 'EV-A-0000168', 'ACTUALIZACION', 12, '2026-11-23', '15:16:00', '16:16:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora', 'Se mantiene afectación electrica en el HUB.'),
(78, 'EV-A-0000168', 'ACTUALIZACION', 4, '2026-11-23', '15:16:00', '16:46:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 30 minutos', 'Persiste la falla eléctrica'),
(79, 'EV-F-0000168', 'FINALIZACION', 2, '2026-11-23', '15:16:00', '17:04:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 48 minutos', 'se restablece servicio eléctrico.'),
(80, 'EV-F-0000166', 'FINALIZACION', 7, '2026-11-23', '19:30:00', '17:06:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Error: Fecha final menor a la inicial', 'Solventado'),
(81, 'EV-I-0000169', 'INICIO', 8, '2026-11-23', '18:59:00', NULL, 8, 2, NULL, '3', '2', 'H1T3P2N5', '11.022906295228516, -63.80329945803808', 4, 'WM014411', NULL, 'AF. OLT HUAWEI T3 PON 2 - ABONADOS AFECTADOS 4: WM013095 - 3493143 - MARIA DE LOS ANGELES MAECA GERARDI DE LOPEZ MENDEZ - WM014411 - 9419421- CARLO PANICCIA PETROSINO - WM014282 - 5473271 - DIEGO DEL JESUS VILLARROEL'),
(82, 'EV-I-0000170', 'INICIO', 8, '2026-11-23', '23:21:00', NULL, 8, 2, NULL, '3', '3', 'H1T3P3N9  -  H1T3P3N6  - H1T3P3N1', '11.023121609315922, -63.803418966912844', 6, 'WM4495', NULL, 'SOPORTE NOC: AF. OLT HUAWEI T3 PON 3 - ABONADOS AFECTADOS 5: WM013091 - 14726355 - ROSEMERY SALAS RIVERO  - WM015199 - 5303729 - MUNES ANTONIO BAZZI BAZZI -  WM013085 - 13293923 - MARIALUISA PROSPERI CASTILLO - WM013093 - 30209700 - ANGELYS GABRIELA MORENO CHACIN  - WM013075 - 4583845 - GERMAN JESUS MOYA LEON'),
(83, 'EV-A-0000170', 'ACTUALIZACION', 12, '2026-11-23', '23:21:00', '08:29:00', 8, 2, NULL, '3', '3', 'H1T3P3N9  -  H1T3P3N6  - H1T3P3N1', '11.023121609315922, -63.803418966912844', 6, 'WM4495', '9 horas 8 minutos', 'Se mantiene falla en la zona.'),
(84, 'EV-A-0000169', 'ACTUALIZACION', 11, '2026-11-23', '18:59:00', '08:30:00', 8, 2, NULL, '3', '2', 'H1T3P2N5', '11.022906295228516, -63.80329945803808', 4, 'WM014411', '13 horas 31 minutos', 'Se mantiene falla en la zona'),
(85, 'EV-I-0000171', 'INICIO', 12, '2026-11-24', '08:59:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB.'),
(86, 'EV-I-0000172', 'INICIO', 11, '2026-11-24', '09:43:00', NULL, 6, 3, NULL, '5', '15', 'H2T5P15N2 | C. LA MIRA, H2T5P15N1 | C. LA MIRA, H2T5P15N6 | C. LA MIRA', '11.142880164504021, -63.87055998886312', 5, 'WM4520', NULL, 'Falla los en la zona: Av Av 31 De Julio, La Mira Sn, Playa El Agua, Municipio Antolin Del Campo\nAbonados asociados: \nAquí tienes los datos extraídos de los abonados que aparecen en la imagen:\nGREGORY JOSE PATInO RODRIGUEZ WM014601\nADRIANA BERNARDA CORREA WM015468\nBRUNILDE MARIA RODRIGUE WM013531\nREBECA ISABEL SUBERO GONZALEZ WM013723\nJOSE ANGEL HERNANDEZ RONDON WM013218'),
(87, 'EV-F-0000171', 'FINALIZACION', 12, '2026-11-24', '08:59:00', '10:02:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 3 minutos', 'Se restableció la electricidad en el hub.'),
(88, 'EV-A-0000169', 'ACTUALIZACION', 11, '2026-11-23', '18:59:00', '10:34:00', 8, 2, NULL, '3', '2', 'H1T3P2N5', '11.022906295228516, -63.80329945803808', 4, 'WM014411', '15 horas 35 minutos', 'SE MANTIENE LA AFECTACIÓN.\nCOORDENADAS: 11.022906295228516, -63.80329945803808\n\nSECTOR: GASPARICO'),
(89, 'EV-A-0000170', 'ACTUALIZACION', 12, '2026-11-23', '23:21:00', '10:37:00', 8, 2, NULL, '3', '3', 'H1T3P3N9  -  H1T3P3N6  - H1T3P3N1', '11.023121609315922, -63.803418966912844', 6, 'WM4495', '11 horas 16 minutos', 'SE MANTIENE LA AFECTACIÓN.\n\nCAJAS: H1T3P3N9 - H1T3P3N6 - H1T3P3N1\n\nCOORDENADAS: 11.023121609315922, -63.803418966912844\n\nSECTOR: GASPARICO'),
(90, 'EV-F-0000172', 'FINALIZACION', 11, '2026-11-24', '09:43:00', '11:55:00', 6, 3, NULL, '5', '15', 'H2T5P15N2 | C. LA MIRA, H2T5P15N1 | C. LA MIRA, H2T5P15N6 | C. LA MIRA', '11.142880164504021, -63.87055998886312', 5, 'WM4520', '2 horas 12 minutos', 'Se observan PON online'),
(91, 'EV-I-0000173', 'INICIO', 4, '2026-11-24', '12:45:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se observa falla eléctrica en la zona'),
(92, 'EV-I-0000174', 'INICIO', 3, '2026-11-24', '13:03:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Afectación eléctrica en el Sectorial de Riomar'),
(93, 'EV-F-0000174', 'FINALIZACION', 3, '2026-11-24', '13:03:00', '13:57:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '54 minutos', 'Afectación eléctrica solventada'),
(94, 'EV-A-0000173', 'ACTUALIZACION', 4, '2026-11-24', '12:45:00', '14:03:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 18 minutos', 'Sin servicio electrico'),
(95, 'EV-F-0000173', 'FINALIZACION', 12, '2026-11-24', '12:45:00', '15:10:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 25 minutos', 'Se restableció el servicio eléctrico en el HUB.'),
(96, 'EV-F-0000173', 'FINALIZACION', 5, '2026-11-24', '12:45:00', '15:16:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 31 minutos', 'Se restablece el servicio electrico'),
(97, 'EV-I-0000175', 'INICIO', 3, '2026-11-24', '13:04:00', NULL, 8, 24, NULL, NULL, '5', 'Z3N4O4P5N2', '10.9574069387,-64.1800906575', 7, 'WM5510', NULL, 'Caja en Los\n\nAbonados afectados: \n\n006149	V-27870737	Elvis Emigdio Hernandez Marin\n007344	V-15675787	Jenny Jose Seijas Marin\n007655	V-31993696	Leonela Isabel Marin Vasquez	\n008289	V-12194757	Kuei Miguel Jaramillo Siu\n009412	V-17897961	Dianelys Adriana Romero Serrano\n009525	V-4653261	Roberto Jose Rodriguez Marin\n012385	V-17899002	Victor Manuel Marin Hernandez'),
(98, 'EV-I-0000176', 'INICIO', 3, '2026-11-24', '15:46:00', NULL, 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Afectación eléctrica en el Sectorial de Garden.'),
(99, 'EV-I-0000177', 'INICIO', 4, '2026-11-24', '16:22:00', NULL, 6, 4, NULL, NULL, NULL, NULL, NULL, 453, NULL, NULL, 'Se observa afectación en la OLT-HUAWEI-MGTA-ARISMENDI(Wave)'),
(100, 'EV-F-0000177', 'FINALIZACION', 4, '2026-11-24', '16:22:00', '16:44:00', 6, 4, NULL, NULL, NULL, NULL, NULL, 453, NULL, '22 minutos', 'Se verifica OLT ONLINE.'),
(101, 'EV-F-0000169', 'FINALIZACION', 11, '2026-11-23', '18:59:00', '16:57:00', 8, 2, NULL, '3', '2', 'H1T3P2N5', '11.022906295228516, -63.80329945803808', 4, 'WM014411', '21 horas 58 minutos', 'Se restablece servicio, abonados online'),
(102, 'EV-F-0000170', 'FINALIZACION', 12, '2026-11-23', '23:21:00', '16:59:00', 8, 2, NULL, '3', '3', 'H1T3P3N9  -  H1T3P3N6  - H1T3P3N1', '11.023121609315922, -63.803418966912844', 6, 'WM4495', '17 horas 38 minutos', 'Se restablece servicio, abonados online'),
(103, 'EV-F-0000175', 'FINALIZACION', 3, '2026-11-24', '13:04:00', '17:02:00', 8, 24, NULL, NULL, '5', 'Z3N4O4P5N2', '10.9574069387,-64.1800906575', 7, 'WM5510', '3 horas 58 minutos', 'Se observa con servicio a los abonado de la caja reportada. Sin embargo, abonado: 12385 V-17899002	Victor Manuel Marin Hernandez aun se observa (offline)'),
(104, 'EV-I-0000178', 'INICIO', 14, '2026-11-24', '17:08:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(105, 'EV-I-0000179', 'INICIO', 14, '2026-11-24', '18:05:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(106, 'EV-A-0000178', 'ACTUALIZACION', 2, '2026-11-24', '17:08:00', '18:09:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 1 minuto', 'Continuamos bajo soporte de baterías, sin servicio electrico en hub'),
(107, 'EV-F-0000179', 'FINALIZACION', 14, '2026-11-24', '18:05:00', '18:12:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '7 minutos', 'Se restablece el servicio eléctrico'),
(108, 'EV-I-0000180', 'INICIO', 14, '2026-11-24', '18:16:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(109, 'EV-F-0000180', 'FINALIZACION', 14, '2026-11-24', '18:16:00', '18:40:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '24 minutos', 'Se restablece el servicio eléctrico'),
(110, 'EV-F-0000176', 'FINALIZACION', 14, '2026-11-24', '15:46:00', '18:45:00', 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 59 minutos', 'Se restablece el servicio eléctrico'),
(111, 'EV-A-0000178', 'ACTUALIZACION', 7, '2026-11-24', '17:08:00', '19:14:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 6 minutos', 'Persiste la falla eléctrica'),
(112, 'EV-A-0000178', 'ACTUALIZACION', 7, '2026-11-24', '17:08:00', '20:09:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 1 minuto', 'Persiste falla eléctrica'),
(113, 'EV-I-0000181', 'INICIO', 8, '2026-11-24', '20:16:00', NULL, 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica.'),
(114, 'EV-F-0000181', 'FINALIZACION', 8, '2026-11-24', '20:16:00', '21:21:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 5 minutos', 'Retorno el servicio electrico.'),
(115, 'EV-A-0000178', 'ACTUALIZACION', 2, '2026-11-24', '17:08:00', '21:23:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas 15 minutos', 'Persiste falla electrica.'),
(116, 'EV-I-0000182', 'INICIO', 14, '2026-11-25', '21:36:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(117, 'EV-F-0000182', 'FINALIZACION', 14, '2026-11-25', '21:36:00', '21:37:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 minuto', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(118, 'EV-I-0000183', 'INICIO', 14, '2026-11-25', '21:28:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(119, 'EV-A-0000178', 'ACTUALIZACION', 7, '2026-11-24', '17:08:00', '22:18:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '5 horas 10 minutos', 'Persiste falla eléctrica'),
(120, 'EV-F-0000183', 'FINALIZACION', 14, '2026-11-25', '21:28:00', '22:24:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '56 minutos', 'Servicio eléctrico restablecido'),
(121, 'EV-F-0000178', 'FINALIZACION', 2, '2026-11-24', '17:08:00', '23:24:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 horas 16 minutos', 'Restituido el servicio electrico.'),
(122, 'EV-I-0000184', 'INICIO', 3, '2026-11-25', '09:09:00', NULL, 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Afectación eléctrica en el Nodo de Casa Alta'),
(123, 'EV-I-0000184', 'INICIO', 5, '2026-11-25', '09:08:00', NULL, 8, 4, NULL, '1', '13', 'H4T1P13N6', '11.002121046, -63.8622111693', 6, 'WM5828', NULL, 'Caja nap con la potencia degradada:\n-Palmedis Otilio Gonzalez Lopez V-11006772\n-Luisa Andrea Moreno Leon V-17846354\n-Ana Gabriela Diaz Lopez  V-17624566\n-Rocio Maryeli Cortes V-13668416\n-Frankyelys Karolina Bravo Velasquez  V-31649694\n-EMP. BOLIVARIANA MINERA DEL EDO NVA ESPARTA (EBOMINE, S.A)  G-200112085'),
(124, 'EV-I-0000185', 'INICIO', 12, '2026-11-25', '11:59:00', NULL, 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB.'),
(125, 'EV-A-0000185', 'ACTUALIZACION', 5, '2026-11-25', '11:59:00', '13:20:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 21 minutos', 'Continua sin servicio electrico'),
(126, 'EV-I-0000186', 'INICIO', NULL, '2026-11-25', '13:24:00', NULL, 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en la zona.'),
(127, 'EV-F-0000186', 'FINALIZACION', NULL, '2026-11-25', '13:24:00', '13:42:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '18 minutos', 'Se restableció el sistema eléctrico'),
(128, 'EV-A-0000185', 'ACTUALIZACION', 12, '2026-11-25', '11:59:00', '14:16:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 17 minutos', 'Se mantiene afectación eléctrica.'),
(129, 'EV-A-0000185', 'ACTUALIZACION', 5, '2026-11-25', '11:59:00', '15:25:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 26 minutos', 'Se mantiene afectación eléctrica.'),
(130, 'EV-I-0000187', 'INICIO', NULL, '2026-11-25', '15:44:00', NULL, 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en la zona'),
(131, 'EV-F-0000185', 'FINALIZACION', 12, '2026-11-25', '11:59:00', '15:56:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 57 minutos', 'Se restablece servicio eléctrico en el hub.'),
(132, 'EV-I-0000188', 'INICIO', 1, '2026-11-25', '16:13:00', NULL, 1, 8, NULL, '0', '0', '0', '0', 0, '0', NULL, 'Se presenta afectación en la zona. (Las Guevaras)'),
(133, 'EV-F-0000187', 'FINALIZACION', NULL, '2026-11-25', '15:44:00', '16:30:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '46 minutos', 'Se restableció el servicio eléctrico'),
(134, 'EV-F-0000188', 'FINALIZACION', 1, '2026-11-25', '16:13:00', '16:33:00', 1, 8, NULL, '0', '0', '0', '0', 0, '0', '20 minutos', 'alerta visual'),
(135, 'EV-I-0000189', 'INICIO', 2, '2026-11-25', '17:40:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación en las OLTs OLT1-N5BDPZ-ZONA3 y OLT2-N5BDPZ-ZONA3\nStatus: Ofline\nSe observa a los usuarios sin consumo.'),
(136, 'EV-F-0000189', 'FINALIZACION', 2, '2026-11-25', '17:40:00', '17:52:00', 1, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '12 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(137, 'EV-I-0000190', 'INICIO', 2, '2026-11-25', '17:40:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, 1222, NULL, NULL, 'Se presenta afectación en las OLTs OLT1-N5BDPZ-ZONA3 y OLT2-N5BDPZ-ZONA3\nStatus: Ofline\nSe observa a los usuarios sin consumo.'),
(138, 'EV-I-0000189', 'INICIO', 14, '2026-11-25', '17:35:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(139, 'EV-F-0000189', 'FINALIZACION', 14, '2026-11-25', '17:35:00', '18:20:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '45 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(140, 'EV-I-0000190', 'INICIO', 14, '2026-11-25', '18:16:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(141, 'EV-F-0000190', 'FINALIZACION', 2, '2026-11-25', '17:40:00', '19:16:00', 1, 6, NULL, NULL, NULL, NULL, NULL, 1222, NULL, '1 hora 36 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(142, 'EV-I-0000191', 'INICIO', 2, '2026-11-25', '18:16:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, 1222, NULL, NULL, 'Se presenta afectación en las OLTs OLT1-N5BDPZ-ZONA3 y OLT2-N5BDPZ-ZONA3\nStatus: Ofline\nSe observa a los usuarios sin consumo.'),
(143, 'EV-F-0000191', 'FINALIZACION', 7, '2026-11-25', '18:16:00', '20:17:00', 1, 6, NULL, NULL, NULL, NULL, NULL, 1222, NULL, '2 horas 37 minutos', 'Solventado'),
(144, 'EV-I-0000192', 'INICIO', 5, '2026-11-26', '14:23:00', NULL, 4, 9, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Sin servicio eléctrico'),
(145, 'EV-F-0000192', 'FINALIZACION', 5, '2026-11-26', '14:23:00', '15:59:00', 4, 9, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 36 minutos', 'Volvio el servicio electrico'),
(146, 'EV-I-0000193', 'INICIO', 14, '2026-11-26', '17:21:00', NULL, 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(147, 'EV-I-0000194', 'INICIO', 2, '2026-11-26', '18:01:00', NULL, 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Sin servicio eléctrico en sectorial Genoves.'),
(148, 'EV-I-0000195', 'INICIO', 12, '2026-11-26', '19:28:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el hub.'),
(149, 'EV-A-0000193', 'ACTUALIZACION', 8, '2026-11-26', '17:21:00', '19:34:00', 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 13 minutos', 'Persiste afectacion electrica.'),
(150, 'EV-A-0000194', 'ACTUALIZACION', 12, '2026-11-26', '18:01:00', '19:34:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 33 minutos', 'Persiste afectación eléctrica.'),
(151, 'EV-F-0000195', 'FINALIZACION', 8, '2026-11-26', '19:28:00', '20:55:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 27 minutos', 'Servicio restablecido en su totalidad tras el retorno del suministro eléctrico'),
(152, 'EV-A-0000193', 'ACTUALIZACION', 8, '2026-11-26', '17:21:00', '20:58:00', 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 37 minutos', 'Se mantiene la afectación por falla de suministro eléctrico.'),
(153, 'EV-A-0000194', 'ACTUALIZACION', 12, '2026-11-26', '18:01:00', '20:59:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 58 minutos', 'Se mantiene la afectación por falla de suministro eléctrico.'),
(154, 'EV-I-0000194', 'INICIO', 14, '2026-11-26', '21:27:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(155, 'EV-F-0000193', 'FINALIZACION', 12, '2026-11-26', '17:21:00', '21:35:00', 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas 14 minutos', 'Retornó el servicio eléctrico.'),
(156, 'EV-I-0000196', 'INICIO', NULL, '2026-11-26', '21:56:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Afectación por falla de suministro eléctrico.'),
(157, 'EV-I-0000196', 'INICIO', NULL, '2026-11-26', '22:07:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla de fluido eléctrico en la zona'),
(158, 'EV-A-0000194', 'ACTUALIZACION', 2, '2026-11-26', '18:01:00', '22:31:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 horas 05 minutos', 'Se mantiene afectación eléctrica en el .'),
(159, 'EV-F-0000194', 'FINALIZACION', 12, '2026-11-26', '18:01:00', '21:42:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 41 minutos', 'Retornó el servicio eléctrico.'),
(160, 'EV-I-0000197', 'INICIO', 12, '2026-11-26', '21:27:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico.'),
(161, 'EV-A-0000197', 'ACTUALIZACION', 12, '2026-11-26', '21:27:00', '22:46:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 19 minutos', 'Origen eléctrico'),
(162, 'EV-A-0000196', 'ACTUALIZACION', NULL, '2026-11-26', '21:56:00', '23:37:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 41 minutos', 'Persiste afectación eléctrica'),
(163, 'EV-A-0000197', 'ACTUALIZACION', 14, '2026-11-26', '21:27:00', '23:39:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 12 minutos', 'Persiste afectación eléctrica.'),
(164, 'EV-F-0000196', 'FINALIZACION', 11, '2026-11-26', '21:56:00', '00:00:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 4 minutos', 'Establecimiento de fluido eléctrico en el HUB'),
(165, 'EV-I-0000198', 'INICIO', 4, '2026-11-27', '09:06:00', NULL, 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en la zona del HUB'),
(166, 'EV-F-0000197', 'FINALIZACION', 12, '2026-11-26', '21:27:00', '00:00:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 33 minutos', 'Se restableció fluido eléctrico'),
(167, 'EV-A-0000198', 'ACTUALIZACION', 4, '2026-11-27', '09:06:00', '11:25:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 19 minutos', 'Persiste falla eléctrica en la zona del HUB'),
(168, 'EV-I-0000199', 'INICIO', 1, '2026-11-27', '12:35:00', NULL, 3, 29, NULL, '0', '0', '0', '0', 0, '0', NULL, 'Se presenta afectación eléctrica'),
(169, 'EV-F-0000198', 'FINALIZACION', 4, '2026-11-27', '09:06:00', '13:16:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas 10 minutos', 'Se restablece afectación eléctrica'),
(170, 'EV-I-0000200', 'INICIO', 1, '2026-11-27', '14:05:00', NULL, 4, 15, NULL, '0', '0', '0', '0', 0, '0', NULL, 'Se presenta afectación eléctrica'),
(171, 'EV-F-0000200', 'FINALIZACION', 1, '2026-11-27', '14:05:00', '14:15:00', 4, 15, NULL, '0', '0', '0', '0', 0, '0', '10 minutos', 'Se restablece afectación eléctrica.'),
(172, 'EV-I-0000201', 'INICIO', NULL, '2026-11-27', '14:21:00', NULL, 5, 1, NULL, '5', '8, 9, 10, 11, 12, 13, 14, 15', NULL, NULL, 197, NULL, NULL, 'Se visualización afectación en el sector Playa Grande. LOSS Parcial (cajas asociadas a la del sector)'),
(173, 'EV-I-0000202', 'INICIO', 10, '2026-11-27', '15:13:00', NULL, 3, 27, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el sectorial.'),
(174, 'EV-F-0000202', 'FINALIZACION', 10, '2026-11-27', '15:13:00', '15:33:00', 3, 27, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '20 minutos', 'Se restablece servicio n el sectorial.'),
(175, 'EV-I-0000203', 'INICIO', 4, '2026-11-27', '15:33:00', NULL, 4, 12, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se observa reinicio de la OLT'),
(176, 'EV-F-0000201', 'FINALIZACION', 1, '2026-11-27', '14:21:00', '15:39:00', 5, 1, NULL, '5', '8, 9, 10, 11, 12, 13, 14, 15', NULL, NULL, 197, NULL, '1 hora 18 minutos', 'Se restablece el servicio (usuarios online)'),
(177, 'EV-I-0000204', 'INICIO', 14, '2026-11-27', '17:58:00', NULL, 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(178, 'EV-I-0000205', 'INICIO', 9, '2026-11-27', '20:00:00', NULL, 3, 31, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'afectación en el sectorial'),
(179, 'EV-I-0000206', 'INICIO', 9, '2026-11-28', '20:20:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Offline'),
(180, 'EV-F-0000204', 'FINALIZACION', 10, '2026-11-27', '17:58:00', '21:48:00', 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 50 minutos', 'Se restablece servicio eléctrico en el sectorial.'),
(181, 'EV-F-0000206', 'FINALIZACION', 9, '2026-11-28', '20:20:00', '22:12:00', 1, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 52 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(182, 'EV-I-0000207', 'INICIO', 9, '2026-11-28', '09:30:00', NULL, 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'afectación eléctrica en el sectorial'),
(183, 'EV-F-0000207', 'FINALIZACION', 9, '2026-11-28', '09:30:00', '09:42:00', 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '12 minutos', 'Restablecido'),
(184, 'EV-I-0000208', 'INICIO', 11, '2026-11-28', '09:50:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla eléctrica en el HUB'),
(185, 'EV-F-0000205', 'FINALIZACION', 9, '2026-11-27', '20:00:00', '00:00:00', 3, 31, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas', 'solventado'),
(186, 'EV-F-0000199', 'FINALIZACION', 1, '2026-11-27', '12:35:00', '00:00:00', 3, 29, NULL, '0', '0', '0', '0', 0, '0', '11 horas 25 minutos', 'solventado'),
(187, 'EV-F-0000203', 'FINALIZACION', 4, '2026-11-27', '15:33:00', '16:03:00', 4, 12, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '30 minutos', 'solventado'),
(188, 'EV-A-0000208', 'ACTUALIZACION', 9, '2026-11-28', '09:50:00', '12:21:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '2 horas 31 minutos', 'Falla eléctrica en el Hub, laborando bajo respaldo electrico'),
(189, 'EV-I-0000209', 'INICIO', 11, '2026-11-28', '13:23:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla en el fluido eléctrico del HUB'),
(190, 'EV-A-0000208', 'ACTUALIZACION', 11, '2026-11-28', '09:50:00', '13:25:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '3 horas 35 minutos', 'Se mantiene falla eléctrica en el HUB'),
(191, 'EV-F-0000208', 'FINALIZACION', 11, '2026-11-28', '09:50:00', '13:46:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '3 horas 56 minutos', 'Se restablece servicio eléctrico'),
(192, 'EV-A-0000209', 'ACTUALIZACION', 11, '2026-11-28', '13:23:00', '14:25:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '1 hora 2 minutos', 'Se mantiene falla eléctrica'),
(193, 'EV-I-0000210', 'INICIO', 11, '2026-11-28', '14:24:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla eléctrica en el HUB'),
(194, 'EV-A-0000210', 'ACTUALIZACION', 11, '2026-11-28', '14:24:00', '15:43:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '1 hora 19 minutos', 'Se mantiene falla de servicio eléctrico'),
(195, 'EV-A-0000209', 'ACTUALIZACION', 11, '2026-11-28', '13:23:00', '15:47:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '2 horas 24 minutos', 'Se mantiene falla de servicio eléctrico'),
(196, 'EV-A-0000209', 'ACTUALIZACION', 7, '2026-11-28', '13:23:00', '16:23:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '3 horas', 'Persiste falla eléctrica'),
(197, 'EV-A-0000210', 'ACTUALIZACION', 10, '2026-11-28', '14:24:00', '16:25:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '2 horas 1 minuto', 'Persiste falla eléctrica en el HUB'),
(198, 'EV-F-0000210', 'FINALIZACION', 7, '2026-11-28', '14:24:00', '17:26:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '3 horas 2 minutos', 'SOLVENTADO'),
(199, 'EV-A-0000209', 'ACTUALIZACION', 10, '2026-11-28', '13:23:00', '17:26:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '4 horas 3 minutos', 'Persiste falla en el HUB.'),
(200, 'EV-A-0000209', 'ACTUALIZACION', 7, '2026-11-28', '13:23:00', '18:28:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '5 horas 5 minutos', 'Persiste falla eléctrica'),
(201, 'EV-I-0000211', 'INICIO', 14, '2026-11-28', '18:36:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(202, 'EV-F-0000209', 'FINALIZACION', 10, '2026-11-28', '13:23:00', '19:30:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '6 horas 7 minutos', 'Se restablece falla eléctrica en el HUB.'),
(203, 'EV-I-0000212', 'INICIO', 14, '2026-11-28', '19:15:00', NULL, 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(204, 'EV-A-0000211', 'ACTUALIZACION', 14, '2026-11-28', '18:36:00', '20:38:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 2 minutos', 'Persiste afectación'),
(205, 'EV-A-0000212', 'ACTUALIZACION', 14, '2026-11-28', '19:15:00', '20:39:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 24 minutos', 'Persiste afectación'),
(206, 'EV-I-0000212', 'INICIO', 10, '2026-11-28', '21:15:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB'),
(207, 'EV-F-0000212', 'FINALIZACION', 14, '2026-11-28', '19:15:00', '21:35:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 día 2 horas 20 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(208, 'EV-F-0000211', 'FINALIZACION', 10, '2026-11-28', '18:36:00', '22:29:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 53 minutos', 'Se restablece servicio eléctrico en el sectorial'),
(209, 'EV-I-0000213', 'INICIO', 4, '2026-11-29', '13:02:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en la zona del HUB'),
(210, 'EV-F-0000213', 'FINALIZACION', 12, '2026-11-29', '13:02:00', '13:22:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '20 minutos', 'Se restableció el servicio eléctrico.'),
(211, 'EV-I-0000214', 'INICIO', NULL, '2026-11-29', '14:25:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo generador eléctrico.'),
(212, 'EV-F-0000214', 'FINALIZACION', NULL, '2026-11-29', '14:25:00', '14:46:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '21 minutos', 'Se restableció el servicio eléctrico; nivel de combustible del generador eléctrico: 68%.'),
(213, 'EV-I-0000215', 'INICIO', NULL, '2026-11-29', '15:01:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Trabajando bajo generador eléctrico.'),
(214, 'EV-F-0000215', 'FINALIZACION', NULL, '2026-11-29', '15:01:00', '15:18:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '17 minutos', 'Se restableció el servicio eléctrico; nivel de combustible del generador eléctrico: 63%.'),
(215, 'EV-I-0000216', 'INICIO', 4, '2026-11-29', '15:58:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en la zona del HUB'),
(216, 'EV-F-0000216', 'FINALIZACION', 10, '2026-11-29', '15:58:00', '16:55:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '57 minutos', 'Se restablece servicio eléctrico en el HUB.'),
(217, 'EV-I-0000217', 'INICIO', 10, '2026-11-29', '17:54:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB'),
(218, 'EV-I-0000218', 'INICIO', 7, '2026-11-29', '18:33:00', NULL, 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica'),
(219, 'EV-I-0000218', 'INICIO', 10, '2026-11-29', '19:00:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB.'),
(220, 'EV-F-0000218', 'FINALIZACION', 7, '2026-11-29', '18:33:00', '19:25:00', 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '25 minutos', 'Se restablece servicio eléctrico en el HUB.'),
(221, 'EV-I-0000219', 'INICIO', 7, '2026-11-29', '19:49:00', NULL, 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla eléctrica'),
(222, 'EV-I-0000220', 'INICIO', 2, '2026-11-29', '19:55:00', NULL, 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB.'),
(223, 'EV-A-0000219', 'ACTUALIZACION', 7, '2026-11-29', '19:49:00', '20:52:00', 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 3 minutos', 'Sin servicio electricoen hub'),
(224, 'EV-A-0000217', 'ACTUALIZACION', 10, '2026-11-29', '17:54:00', '21:19:00', 4, 15, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '3 horas 25 minutos', 'Continuamos sin servicio eléctrico, gasolina de la planta en un 47%'),
(225, 'EV-A-0000217', 'ACTUALIZACION', 2, '2026-11-29', '17:54:00', '22:17:00', 4, 15, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '4 horas 23 minutos', '_Continuamos sin servicio eléctrico, gasolina de la planta en un 30%_'),
(226, 'EV-A-0000219', 'ACTUALIZACION', 7, '2026-11-29', '19:49:00', '22:36:00', 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 47 minutos', 'Persiste falla eléctrica'),
(227, 'EV-F-0000219', 'FINALIZACION', 7, '2026-11-29', '19:49:00', '22:53:00', 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 4 minutos', 'solventado'),
(228, 'EV-A-0000217', 'ACTUALIZACION', 7, '2026-11-29', '17:54:00', '23:01:00', 4, 15, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '5 horas 7 minutos', 'Persiste falla eléctrica'),
(229, 'EV-A-0000217', 'ACTUALIZACION', 10, '2026-11-29', '17:54:00', '23:55:00', 4, 15, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '6 horas 1 minuto', 'Persiste falla eléctrica'),
(230, 'EV-A-0000217', 'ACTUALIZACION', 10, '2026-11-29', '17:54:00', '00:48:00', 4, 15, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '6 horas 54 minutos', 'Persiste falla eléctrica'),
(231, 'EV-F-0000217', 'FINALIZACION', 2, '2026-11-29', '17:54:00', '01:03:00', 4, 15, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '7 horas 9 minutos', 'Se restablece servicio electrico en hub'),
(232, 'EV-F-0000220', 'FINALIZACION', 2, '2026-11-29', '19:55:00', '23:53:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 4 minutos', 'solventado'),
(233, 'EV-I-0000221', 'INICIO', 5, '2026-11-30', '09:30:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Soporte NOC: Sin servicio eléctrico'),
(234, 'EV-I-0000221', 'INICIO', 12, '2026-11-30', '09:28:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB.'),
(235, 'EV-F-0000221', 'FINALIZACION', 5, '2026-11-30', '09:30:00', '10:06:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '36 minutos', 'Se restableció el servicio eléctrico.'),
(236, 'EV-I-0000222', 'INICIO', 12, '2026-11-30', '11:48:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB.'),
(237, 'EV-A-0000222', 'ACTUALIZACION', 12, '2026-11-30', '11:48:00', '12:51:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 3 minutos', 'Se mantiene afectación eléctrica.'),
(238, 'EV-I-0000223', 'INICIO', 9, '2026-11-30', '13:25:00', NULL, 4, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo el respaldo eléctrico'),
(239, 'EV-F-0000222', 'FINALIZACION', 1, '2026-11-30', '11:48:00', '13:39:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 51 minutos', 'Continua afectación eléctrica.'),
(240, 'EV-I-0000224', 'INICIO', 1, '2026-11-30', '13:45:00', NULL, 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica'),
(241, 'EV-I-0000225', 'INICIO', 1, '2026-11-30', '11:50:00', NULL, 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Respaldo electrico'),
(242, 'EV-A-0000225', 'ACTUALIZACION', 1, '2026-11-30', '11:50:00', '15:00:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 10 minutos', 'Continua afectación eléctrica'),
(243, 'EV-F-0000223', 'FINALIZACION', 9, '2026-11-30', '13:25:00', '15:00:00', 4, 6, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 35 minutos', 'Se restablece la afectación eléctrica.'),
(244, 'EV-A-0000225', 'ACTUALIZACION', 1, '2026-11-30', '11:50:00', '15:48:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 58 minutos', 'CONTINUA AFECTACION ELECTRICA.'),
(245, 'EV-A-0000225', 'ACTUALIZACION', 12, '2026-11-30', '11:50:00', '16:41:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas 51 minutos', 'Se mantiene afectación eléctrica.'),
(246, 'EV-A-0000225', 'ACTUALIZACION', 10, '2026-11-30', '11:50:00', '17:36:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '5 horas 46 minutos', 'Persiste falla eléctrica en el HUB.'),
(247, 'EV-A-0000225', 'ACTUALIZACION', 10, '2026-11-30', '11:50:00', '18:49:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 horas 59 minutos', 'Persiste falla en el HUB.'),
(248, 'EV-F-0000225', 'FINALIZACION', 10, '2026-11-30', '11:50:00', '18:54:00', 4, 16, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '7 horas 4 minutos', 'Se restablece servicio eléctrico en el HUB.'),
(249, 'EV-I-0000226', 'INICIO', 10, '2026-11-30', '17:27:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB.'),
(250, 'EV-F-0000226', 'FINALIZACION', 10, '2026-11-30', '17:27:00', '19:13:00', 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '1 hora 46 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(251, 'EV-I-0000227', 'INICIO', 10, '2026-11-30', '18:50:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB.'),
(252, 'EV-I-0000226', 'INICIO', 2, '2026-11-30', '18:53:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Sin servicio electrico en hub.'),
(253, 'EV-I-0000228', 'INICIO', 10, '2026-12-01', '20:00:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, 0, 'ST', NULL, 'Se presenta falla eléctrica en el HUB.'),
(254, 'EV-A-0000226', 'ACTUALIZACION', 10, '2026-11-30', '17:27:00', '20:38:00', 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '3 horas 11 minutos', 'Persiste falla eléctrica en el HUB.'),
(255, 'EV-F-0000227', 'FINALIZACION', 10, '2026-11-30', '18:50:00', '20:40:00', 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '1 día 1 hora 50 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(256, 'EV-A-0000227', 'ACTUALIZACION', 10, '2026-11-30', '18:50:00', '20:40:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '1 día 1 hora 50 minutos', 'Persiste falla eléctrica en el HUB.');
INSERT INTO `registros` (`id`, `id_evento`, `estado`, `analista_id`, `fecha_inicio`, `hora_inicio`, `hora_accion`, `tipo_falla_id`, `equipo_id`, `origen`, `tarjeta`, `pon`, `caja_nap`, `coordenadas`, `usuarios`, `ticket`, `tiempo_afectacion`, `observacion`) VALUES
(257, 'EV-F-0000226', 'FINALIZACION', 10, '2026-11-30', '17:27:00', '20:55:00', 4, 14, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '3 horas 28 minutos', 'Se restablece servicio eléctrico en el HUB.'),
(258, 'EV-F-0000228', 'FINALIZACION', 10, '2026-12-01', '20:00:00', '21:23:00', 4, 18, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '1 hora 23 minutos', 'Se restablece servicio eléctrico en el HUB.'),
(259, 'EV-A-0000227', 'ACTUALIZACION', 7, '2026-11-30', '18:50:00', '21:46:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '2 horas 56 minutos', 'Persste falla eléctrica.'),
(260, 'EV-F-0000227', 'FINALIZACION', 7, '2026-11-30', '18:50:00', '22:42:00', 4, 22, NULL, NULL, NULL, NULL, NULL, 0, 'ST', '3 horas 52 minutos', 'solventado'),
(261, 'EV-F-0000224', 'FINALIZACION', 1, '2026-11-30', '13:45:00', '01:50:00', 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '12 horas 5 minutos', 'Se restablece servicio eléctrico en el Sectorial'),
(262, 'EV-I-0000229', 'INICIO', 11, '2026-12-01', '11:03:00', NULL, 5, 2, NULL, '15', '3', 'Z1O2P2N4 | NAP 2 Redoma', '10.990168955208665, -63.83909958408711', 5, 'WM6740', NULL, 'Se reporta falla Los en la OLT HUAWEI-MARIÑO-BLUESKY(Wave)	Tarjeta/Puerto 15 / 3\nAbonados asociados:\nWM015570 - 500927533 - CESSWIMWEAR, C.A\nWM003841 - 304218419 - PETALOS DE ROSAS PETALOS CA\nWM001153 - 315102560 - ESCUELA PRACTICA DE NEGOCIOS EPRAN, C.A.\nWM010447 - 297556279 - DISTRIBUIDORA EL PORTICO 2009,\nWM003918 - 27000124 - ALEJANDRO JESUS DIAZ MARVA'),
(263, 'EV-I-0000230', 'INICIO', 5, '2026-12-01', '13:41:00', NULL, 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Soporte NOC: Corte de fluido eléctrico'),
(264, 'EV-I-0000231', 'INICIO', 1, '2026-12-01', '16:02:00', NULL, 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica'),
(265, 'EV-F-0000230', 'FINALIZACION', 5, '2026-12-01', '13:41:00', '16:00:00', 3, 27, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 19 minutos', 'Se restablece afectación eléctrica'),
(266, 'EV-F-0000231', 'FINALIZACION', 14, '2026-12-01', '16:02:00', '16:15:00', 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '13 minutos', 'Se restablece servicio eléctrico'),
(267, 'EV-I-0000232', 'INICIO', NULL, '2026-12-01', '16:12:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(268, 'EV-A-0000232', 'ACTUALIZACION', 14, '2026-12-01', '16:12:00', '18:19:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 7 minutos', 'Origen eléctrico'),
(269, 'EV-A-0000232', 'ACTUALIZACION', 14, '2026-12-01', '16:12:00', '19:38:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 26 minutos', 'Persiste afectación, 35% de reserva en generador'),
(270, 'EV-F-0000232', 'FINALIZACION', 14, '2026-12-01', '16:12:00', '19:57:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 45 minutos', 'Restablecido el servicio eléctrico'),
(271, 'EV-I-0000233', 'INICIO', 14, '2026-12-01', '19:48:00', NULL, 1, 11, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Reinicio en las OLTs registrado'),
(272, 'EV-F-0000233', 'FINALIZACION', 14, '2026-12-01', '19:48:00', '19:56:00', 1, 11, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '8 minutos', 'Se verifican usuarios afectados por reinicio'),
(273, 'EV-I-0000234', 'INICIO', 14, '2026-12-02', '20:45:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, 1226, NULL, NULL, 'Afectación en las OLTs'),
(274, 'EV-F-0000234', 'FINALIZACION', 14, '2026-12-02', '20:45:00', '21:11:00', 1, 6, NULL, NULL, NULL, NULL, NULL, 1226, NULL, '26 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(275, 'EV-I-0000235', 'INICIO', 14, '2026-12-02', '20:57:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, 1226, NULL, NULL, 'Afectación en las OLTs'),
(276, 'EV-F-0000235', 'FINALIZACION', 14, '2026-12-02', '20:57:00', '22:10:00', 1, 6, NULL, NULL, NULL, NULL, NULL, 1226, NULL, '1 hora 13 minutos', 'Servicios online.'),
(277, 'EV-I-0000236', 'INICIO', NULL, '2026-12-02', '08:00:00', NULL, 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. LA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (7 HORAS CONTINUAS SIN ENERGÍA)'),
(278, 'EV-A-0000236', 'ACTUALIZACION', 9, '2026-12-02', '08:00:00', '09:19:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 19 minutos', 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. LA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (8 HORAS CON 20 MINUTOS CONTINUAS SIN ENERGÍA)'),
(279, 'EV-A-0000236', 'ACTUALIZACION', 9, '2026-12-02', '08:00:00', '10:12:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 12 minutos', 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. LA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (9 HORAS CON 12 MINUTOS CONTINUAS SIN ENERGÍA)'),
(280, 'EV-A-0000236', 'ACTUALIZACION', 9, '2026-12-02', '08:00:00', '10:47:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '9 horas 47 minutos', 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. LA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (9 HORAS CON 47 MINUTOS CONTINUAS SIN ENERGÍA)'),
(281, 'EV-A-0000236', 'ACTUALIZACION', 9, '2026-12-02', '08:00:00', '12:10:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '12 horas 15 minutos', 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. LA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (12 HORAS CON 15 MINUTOS CONTINUAS SIN ENERGÍA)'),
(282, 'EV-F-0000229', 'FINALIZACION', 11, '2026-12-01', '11:03:00', '13:14:00', 5, 2, NULL, '15', '3', 'Z1O2P2N4 | NAP 2 Redoma', '10.990168955208665, -63.83909958408711', 5, 'WM6740', '1 día 2 horas 11 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(283, 'EV-A-0000236', 'ACTUALIZACION', 9, '2026-12-02', '08:00:00', '13:48:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '12 horas 48 minutos', 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. LA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (12 HORAS CON 48 MINUTOS CONTINUAS SIN ENERGÍA)'),
(284, 'EV-I-0000237', 'INICIO', 9, '2026-12-02', '13:57:00', NULL, 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo respaldo eléctrico'),
(285, 'EV-A-0000236', 'ACTUALIZACION', 9, '2026-12-02', '08:00:00', '14:30:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '13 horas 30 minutos', 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. LA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (13 HORAS CON 30 MINUTOS CONTINUAS SIN ENERGÍA)'),
(286, 'EV-A-0000236', 'ACTUALIZACION', 9, '2026-12-02', '08:00:00', '14:40:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '13 horas 40 minutos', 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA DONDE SE ENCUENTRA EL HUB VISTA HERMOSA. \nLA FALLA SE REGISTRA DESDE LAS 01:00:00 AM (13 HORAS CON 40 MINUTOS CONTINUAS SIN ENERGÍA)\n\nSe encuentra laborando bajo respaldo eléctrico'),
(287, 'EV-F-0000236', 'FINALIZACION', 12, '2026-12-02', '08:00:00', '14:55:00', 4, 23, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '13 horas 55 minutos', 'Onu online'),
(288, 'EV-A-0000237', 'ACTUALIZACION', 12, '2026-12-02', '13:57:00', '14:58:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 1 minuto', 'Laborando bajo respaldo eléctrico'),
(289, 'EV-A-0000237', 'ACTUALIZACION', 12, '2026-12-02', '13:57:00', '16:13:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 16 minutos', 'Se mantiene afectación eléctrica.'),
(290, 'EV-A-0000237', 'ACTUALIZACION', 12, '2026-12-02', '13:57:00', '16:56:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 01 minutos', 'Se mantiene afectación eléctrica en el HUB.'),
(291, 'EV-F-0000237', 'FINALIZACION', 12, '2026-12-02', '13:57:00', '17:45:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 48 minutos', 'Se restablece el servicio eléctrico en el HUB.'),
(292, 'EV-I-0000238', 'INICIO', 7, '2026-12-02', '18:19:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Posible falla eléctrica'),
(293, 'EV-A-0000238', 'ACTUALIZACION', 8, '2026-12-02', '18:19:00', '19:29:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 10 minutos', 'Persiste falla eléctrica.'),
(294, 'EV-I-0000239', 'INICIO', 8, '2026-12-02', '19:09:00', NULL, 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'SE PRESENTA FALLA ELÉCTRICA EN LA ZONA.'),
(295, 'EV-A-0000238', 'ACTUALIZACION', 8, '2026-12-02', '18:19:00', '20:20:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 1 minuto', 'Persiste afectación eléctrica.'),
(296, 'EV-A-0000239', 'ACTUALIZACION', 8, '2026-12-02', '19:09:00', '20:22:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 13 minutos', 'Persiste afectación eléctrica.'),
(297, 'EV-A-0000238', 'ACTUALIZACION', 14, '2026-12-02', '18:19:00', '21:45:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 26 minutos', 'Persiste afectación'),
(298, 'EV-F-0000239', 'FINALIZACION', 14, '2026-12-02', '19:09:00', '22:05:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 56 minutos', 'Se restablece el servicio'),
(299, 'EV-A-0000238', 'ACTUALIZACION', 8, '2026-12-02', '18:19:00', '22:26:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas 7 minutos', 'Persiste afectación.'),
(300, 'EV-F-0000238', 'FINALIZACION', 8, '2026-12-02', '18:19:00', '23:24:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '5 horas 5 minutos', 'Se restablece servicio eléctrico en el HUB.'),
(301, 'EV-A-0000184', 'ACTUALIZACION', 5, '2026-11-25', '09:09:00', '08:56:00', 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '7 días 23 horas 47 minutos', 'Algunos abonados continúan con la potencia elevada'),
(302, 'EV-I-0000240', 'INICIO', 1, '2026-12-03', '10:27:00', NULL, 6, 4, NULL, '1', '13', 'H4T1P13', '11.0035201242, -63.8615378703', 35, NULL, NULL, 'Mantenimiento correctivo por parte del equipo de operaciones'),
(303, 'EV-I-0000241', 'INICIO', 1, '2026-12-03', '10:40:00', NULL, 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica'),
(304, 'EV-F-0000184', 'FINALIZACION', 5, '2026-11-25', '09:09:00', '10:46:00', 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '8 días 1 hora 37 minutos', 'pf'),
(305, 'EV-I-0000242', 'INICIO', NULL, '2026-12-03', '10:49:00', NULL, 5, 1, NULL, '9', '4', NULL, NULL, 9, NULL, NULL, 'SE PRESENTA ALERTA LOS PARCIAL. AL OBTENER MAYOR INFORMACIÓN SE ENVIARA POR ESTE MEDIO.'),
(306, 'EV-A-0000242', 'ACTUALIZACION', NULL, '2026-12-03', '10:49:00', '11:08:00', 5, 1, NULL, '9', '4', NULL, NULL, 9, NULL, '19 minutos', 'SE PRESENTA ALERTA LOS PARCIAL. \n\nCaja NAP: T9P4N9\n* WS003510 | C.I: 15244000 – Ancelis Celeste Caraballo Campos\n* WS000785 | C.I: 10884961 – Lilioska Bernardette Totesautt Riquezes\n* WS003971 | C.I: 32215455 – Alexandra Nazareth Figueroa Romero\n* WS001547 | C.I: 18788590 – Gerardo Alberto Albino Riera\n* WS000682 | C.I: 29583209 – Jesús David Zabaleta Marín\n* WS003954 | C.I: 5864991 – Fernando Del Valle Loran\n\nCaja NAP: T9P9N2\n* WS003666 | C.I: 32803066 – Pedro José Suárez Noriega\n\nCaja NAP: T4P1N7\n* WS003944 | C.I: 13273452 – Teodardo Rafael Alcalá Jiménez\nSE PRESENTA ALERTA LOS PARCIAL. \n\nCaja NAP: T9P4N8\n* WS000757 | C.I: 26422259 – Héctor Alejandro Quijada Ugas'),
(307, 'EV-I-0000243', 'INICIO', NULL, '2026-12-03', '11:19:00', NULL, 1, 6, NULL, NULL, NULL, NULL, NULL, 1229, NULL, NULL, 'Se registra evento en HUB BOCA DE POZO: *OLT OFFLINE*. Usuarios asociados 1229.'),
(308, 'EV-I-0000244', 'INICIO', NULL, '2026-12-03', '11:31:00', NULL, 4, 25, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla de energía en la zona donde se ubica el HUB BOCA DE RÍO. Bajo soporte de banco de baterías'),
(309, 'EV-F-0000244', 'FINALIZACION', NULL, '2026-12-03', '11:31:00', '11:39:00', 4, 25, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '8 minutos', 'Restablecido el servicio eléctrico'),
(310, 'EV-F-0000242', 'FINALIZACION', NULL, '2026-12-03', '10:49:00', '13:10:00', 5, 1, NULL, '9', '4', NULL, NULL, 9, NULL, '2 horas 21 minutos', 'Se observa PON ONLINE'),
(311, 'EV-F-0000243', 'FINALIZACION', NULL, '2026-12-03', '11:19:00', '13:13:00', 1, 6, NULL, NULL, NULL, NULL, NULL, 1229, NULL, '1 hora 54 minutos', 'Se observa ONLINE las OLT´s HUB BOCA DE POZO'),
(312, 'EV-F-0000241', 'FINALIZACION', 1, '2026-12-03', '10:40:00', '13:17:00', 3, 26, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 37 minutos', 'Se restablece el servicio eléctrico'),
(313, 'EV-I-0000245', 'INICIO', NULL, '2026-12-03', '13:16:00', NULL, 4, 19, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se registra falla eléctrica en el sector donde se encuentra el HUB. Bajo soporte de banco de baterías.'),
(314, 'EV-A-0000245', 'ACTUALIZACION', NULL, '2026-12-03', '13:16:00', '14:19:00', 4, 19, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 3 minutos', 'Se mantiene falla eléctrica en la zona'),
(315, 'EV-A-0000245', 'ACTUALIZACION', NULL, '2026-12-03', '13:16:00', '14:22:00', 4, 19, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 6 minutos', 'Soporte NOC: Continúa sin servicio electrico'),
(316, 'EV-I-0000246', 'INICIO', 1, '2026-12-03', '14:36:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica'),
(317, 'EV-F-0000246', 'FINALIZACION', 1, '2026-12-03', '14:36:00', '14:48:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '12 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(318, 'EV-I-0000247', 'INICIO', 1, '2026-12-03', '15:17:00', NULL, 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica'),
(319, 'EV-A-0000245', 'ACTUALIZACION', NULL, '2026-12-03', '13:16:00', '15:23:00', 4, 19, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 7 minutos', 'Se mantiene falla eléctrica en la zona'),
(320, 'EV-F-0000245', 'FINALIZACION', NULL, '2026-12-03', '13:16:00', '16:23:00', 4, 19, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 7 minutos', 'Se restablece afectación eléctrica'),
(321, 'EV-F-0000247', 'FINALIZACION', 8, '2026-12-03', '15:17:00', '17:51:00', 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 34 minutos', 'Se restablece el servicio eléctrico en el sector tras falla de energía en el Nodo Pinamar.'),
(322, 'EV-I-0000248', 'INICIO', 8, '2026-12-03', '22:44:00', NULL, 3, 31, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se registra caída de enlaces RF en el Nodo Spartasuits motivada por corte del servicio eléctrico.'),
(323, 'EV-F-0000248', 'FINALIZACION', 8, '2026-12-03', '22:44:00', '23:10:00', 3, 31, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '26 minutos', 'Restablecimiento del servicio eléctrico en la zona.'),
(324, 'EV-I-0000249', 'INICIO', 5, '2026-12-04', '08:52:00', NULL, 7, 4, NULL, '1', '13', 'H4T1P13N4', '11.0035201242, -63.8615378703', 5, 'WM7598', NULL, 'Soporte NOC: Caja nap con la potencia elevada, usuarios afectados: \nWM000722 | C.I: 14010733 – Berkys Trinidad Rojas\n\nWM002431 | C.I: 18399096 – José Alejandro Carreño \n\nWM008680 | C.I: 30008609 – Rafael Alejandro Serra Mundarain \n\nWM010783 | C.I: 27547241 – Diosmaris Del Valle Astudillo Patiño'),
(325, 'EV-I-0000250', 'INICIO', 6, '2026-12-04', '08:55:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se registra caída de fluido eléctrico en el HUB'),
(326, 'EV-A-0000250', 'ACTUALIZACION', 6, '2026-12-04', '08:55:00', '09:49:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '54 minutos', 'Se registra caída de fluido eléctrico en el HUB'),
(327, 'EV-I-0000251', 'INICIO', 5, '2026-12-04', '09:53:00', NULL, 7, 10, NULL, '9', '4', 'Z3O9P4N22', '10.969235, -64.177909', NULL, NULL, NULL, 'Se estarán realizando mantenimientos en la caja Z3O9P4N22'),
(328, 'EV-A-0000250', 'ACTUALIZACION', 6, '2026-12-04', '08:55:00', '10:45:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 50 minutos', 'Persiste la falla de fluido eléctrico en el HUB. Se mantiene el monitoreo operativo.'),
(329, 'EV-A-0000250', 'ACTUALIZACION', 5, '2026-12-04', '08:55:00', '11:43:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 48 minutos', 'Continua sin servicio electrico'),
(330, 'EV-F-0000250', 'FINALIZACION', 6, '2026-12-04', '08:55:00', '11:51:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 56 minutos', 'Se restableció el fluido eléctrico en el HUB'),
(331, 'EV-A-0000252', 'ACTUALIZACION', 5, '2026-12-04', '10:04:00', '12:39:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 35 minutos', 'Continúa sin servicio eléctrico.'),
(332, 'EV-I-0000253', 'INICIO', 5, '2026-12-04', '11:45:00', NULL, 3, 27, NULL, '2', '12', NULL, NULL, NULL, NULL, NULL, 'Sin servicio electrico'),
(333, 'EV-I-0000254', 'INICIO', NULL, '2026-12-04', '13:37:00', NULL, 6, 1, NULL, '11', '6', 'T11P6N9; T11P6N12', '10.612636, -63.254471', 12, NULL, NULL, 'Se presenta caída total en los. Se inicia diagnóstico y monitoreo operativo.'),
(334, 'EV-I-0000255', 'INICIO', NULL, '2026-12-04', '15:06:00', NULL, 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'se presenta falla de energía en la zona.'),
(335, 'EV-F-0000253', 'FINALIZACION', 5, '2026-12-04', '11:45:00', '15:51:00', 3, 27, NULL, '2', '12', NULL, NULL, NULL, NULL, '4 horas 6 minutos', 'Soporte NOC: Se restablece servicio eléctrico.'),
(336, 'EV-A-0000252', 'ACTUALIZACION', 5, '2026-12-04', '10:04:00', '15:52:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas y 41 minutos', 'Soporte NOC: Continúa sin servicio eléctrico.'),
(337, 'EV-A-0000255', 'ACTUALIZACION', NULL, '2026-12-04', '15:06:00', '16:07:00', 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 1 minuto', 'Continúa sin servicio eléctrico.'),
(338, 'EV-F-0000252', 'FINALIZACION', 5, '2026-12-04', '10:04:00', '16:33:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 horas 29 minutos', 'Se restableció el servicio eléctrico.'),
(339, 'EV-A-0000255', 'ACTUALIZACION', 10, '2026-12-04', '15:06:00', '17:12:00', 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 6 minutos', 'Persiste afectación en el HUB.'),
(340, 'EV-A-0000255', 'ACTUALIZACION', 10, '2026-12-04', '15:06:00', '18:40:00', 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 34 minutos', 'Persiste afectación en el HUB.'),
(341, 'EV-F-0000255', 'FINALIZACION', NULL, '2026-12-04', '15:06:00', '19:32:00', 4, 20, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas 26 minutos', 'Se restablece servicio en el HUB.'),
(342, 'EV-I-0000256', 'INICIO', NULL, '2026-12-04', '19:10:00', NULL, 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Afectación eléctrica en el sectorial.'),
(343, 'EV-F-0000256', 'FINALIZACION', NULL, '2026-12-04', '19:10:00', '20:00:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 día 50 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(344, 'EV-I-0000257', 'INICIO', NULL, '2026-12-04', '19:40:00', NULL, 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Afectación eléctrica en el sectorial.'),
(345, 'EV-A-0000257', 'ACTUALIZACION', 14, '2026-12-04', '19:40:00', '22:08:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 28 minutos', 'Persiste afectación'),
(346, 'EV-F-0000257', 'FINALIZACION', 14, '2026-12-04', '19:40:00', '22:09:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 29 minutos', 'Se restablece el servicio'),
(347, 'EV-I-0000258', 'INICIO', 1, '2026-12-05', '08:00:00', NULL, 5, 5, NULL, '1', '8', 'H3T1P7N5, H3T1P7N6', '10.936884974898712, -63.89750605462823, 10.937713936037836, -63.89809889992028', 2, 'WM6714, WM14809', NULL, 'Se presenta alerta de LOSS Parcial'),
(348, 'EV-I-0000259', 'INICIO', 6, '2026-12-05', '10:22:00', NULL, 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta caída del fluido eléctrico en el HUB.'),
(349, 'EV-I-0000260', 'INICIO', 6, '2026-12-05', '10:23:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Falla de fluido eléctrico registrada en el HUB.'),
(350, 'EV-F-0000254', 'FINALIZACION', NULL, '2026-12-04', '13:37:00', '20:18:00', 6, 1, NULL, '11', '6', 'T11P6N9; T11P6N12', '10.612636, -63.254471', 12, NULL, '6 horas 41 minutos', 'Abonados online'),
(351, 'EV-A-0000259', 'ACTUALIZACION', 11, '2026-12-05', '10:22:00', '11:36:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 14 minutos', 'Se mantiene falla eléctrica en el HUB'),
(352, 'EV-A-0000260', 'ACTUALIZACION', 6, '2026-12-05', '10:23:00', '11:37:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 hora 14 minutos', 'Se mantiene falla eléctrica en el HUB'),
(353, 'EV-I-0000261', 'INICIO', 11, '2026-12-05', '12:45:00', NULL, 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla eléctrica en el HUB'),
(354, 'EV-A-0000259', 'ACTUALIZACION', 11, '2026-12-05', '10:22:00', '12:51:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 29 minutos', 'Se mantiene falla eléctrica en el HUB'),
(355, 'EV-A-0000260', 'ACTUALIZACION', 6, '2026-12-05', '10:23:00', '12:52:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 29 minutos', 'Se mantiene falla eléctrica en el HUB'),
(356, 'EV-F-0000261', 'FINALIZACION', 11, '2026-12-05', '12:45:00', '13:05:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '20 minutos', 'Se restablece falla eléctrica en el HUB'),
(357, 'EV-I-0000262', 'INICIO', 4, '2026-12-05', '13:26:00', NULL, 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en la zona del HUB'),
(358, 'EV-I-0000263', 'INICIO', 4, '2026-12-05', '13:28:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB'),
(359, 'EV-I-0000264', 'INICIO', 4, '2026-12-05', '13:31:00', NULL, 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en la zona del HUB'),
(360, 'EV-I-0000264', 'INICIO', 1, '2026-12-05', '13:31:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB'),
(361, 'EV-I-0000265', 'INICIO', 4, '2026-12-05', '13:34:00', NULL, 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el HUB'),
(362, 'EV-F-0000259', 'FINALIZACION', 1, '2026-12-05', '10:22:00', '13:35:00', 4, 14, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 13 minutos', 'Se restablece afectación eléctrica'),
(363, 'EV-A-0000260', 'ACTUALIZACION', 1, '2026-12-05', '10:23:00', '13:39:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 16 minutos', 'Se mantiene falla eléctrica en el HUB'),
(364, 'EV-F-0000264', 'FINALIZACION', 4, '2026-12-05', '13:31:00', '13:41:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '10 minutos', 'Se restableció el servicio eléctrico en el HUB'),
(365, 'EV-F-0000265', 'FINALIZACION', 4, '2026-12-05', '13:34:00', '13:48:00', 4, 21, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '14 minutos', 'Se restableció el servicio eléctrico en el HUB'),
(366, 'EV-F-0000263', 'FINALIZACION', 1, '2026-12-05', '13:28:00', '13:51:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '23 minutos', 'Se restableció el servicio eléctrico en el HUB'),
(367, 'EV-A-0000260', 'ACTUALIZACION', 1, '2026-12-05', '10:23:00', '14:21:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '3 horas 58 minutos', 'Se mantiene falla eléctrica en el HUB'),
(368, 'EV-I-0000266', 'INICIO', 11, '2026-12-05', '15:03:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', NULL, 'Falla eléctrica en el HUB'),
(369, 'EV-A-0000260', 'ACTUALIZACION', 11, '2026-12-05', '10:23:00', '15:23:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '5 horas', 'Se mantiene falla eléctrica'),
(370, 'EV-F-0000266', 'FINALIZACION', 11, '2026-12-05', '15:03:00', '15:20:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, 'ST', '17 minutos', 'Se restablece servicio eléctrico'),
(371, 'EV-A-0000251', 'ACTUALIZACION', 11, '2026-12-04', '09:53:00', '15:35:00', 7, 10, NULL, '9', '4', 'Z3O9P4N22', '10.969235, -64.177909', NULL, NULL, '1 día 5 horas 42 minutos', 'Se mantiene degradación del servicio'),
(372, 'EV-A-0000240', 'ACTUALIZACION', 11, '2026-12-03', '10:27:00', '15:39:00', 6, 4, NULL, '1', '13', 'H4T1P13', '11.0035201242, -63.8615378703', 35, NULL, '2 días 5 horas 12 minutos', 'Se mantiene degradación del servicio'),
(373, 'EV-F-0000249', 'FINALIZACION', 5, '2026-12-04', '08:52:00', '15:39:00', 7, 4, NULL, '1', '13', 'H4T1P13N4', '11.0035201242, -63.8615378703', 5, 'WM7598', '1 día 6 horas 47 minutos', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(374, 'EV-A-0000249', 'ACTUALIZACION', 4, '2026-12-04', '08:52:00', '15:45:00', 8, 4, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 día 6 horas 53 minutos', 'Caja con potencia degradada'),
(375, 'EV-A-0000260', 'ACTUALIZACION', 12, '2026-12-05', '10:23:00', '16:21:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 horas 02 minutos', 'Se mantiene afectación eléctrica.'),
(376, 'EV-F-0000260', 'FINALIZACION', 12, '2026-12-05', '10:23:00', '17:46:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 horas 23 minutos', 'Se restableció servicio electrico.'),
(377, 'EV-F-0000262', 'FINALIZACION', 4, '2026-12-05', '13:26:00', '17:47:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 horas 21 minutos', 'se restablecio servicio electrico'),
(378, 'EV-I-0000267', 'INICIO', 14, '2026-12-05', '18:26:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(379, 'EV-F-0000267', 'FINALIZACION', 14, '2026-12-05', '18:26:00', '18:27:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 minuto', 'CIERRE AUTOMATICO POR CORRECCION DE DATOS'),
(380, 'EV-I-0000268', 'INICIO', 14, '2026-12-05', '18:17:00', NULL, 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(381, 'EV-F-0000268', 'FINALIZACION', 14, '2026-12-05', '18:17:00', '18:30:00', 3, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '13 minutos', 'Se restablece'),
(382, 'EV-I-0000269', 'INICIO', 14, '2026-12-05', '19:27:00', NULL, 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Origen eléctrico'),
(383, 'EV-I-0000270', 'INICIO', 12, '2026-12-06', '20:54:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica.'),
(384, 'EV-F-0000270', 'FINALIZACION', 3, '2026-12-06', '20:54:00', '21:24:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '0 min', 'Se restableció falla eléctrica en el hub'),
(385, 'EV-F-0000269', 'FINALIZACION', 14, '2026-12-05', '19:27:00', '21:48:00', 3, 28, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '2 horas 21 minutos', 'Se restablece el servicio'),
(386, 'EV-I-0000271', 'INICIO', NULL, '2026-12-05', '23:26:00', NULL, 4, 19, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'PRUEBA 2'),
(387, 'EV-F-0000271', 'FINALIZACION', NULL, '2026-12-05', '23:26:00', '23:34:00', 4, 19, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '8 min', 'FP'),
(388, 'EV-I-0000272', 'INICIO', 10, '2026-12-06', '08:50:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo respaldo de batería.'),
(389, 'EV-I-0000272', 'INICIO', 10, '2026-12-06', '08:50:00', NULL, 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo respaldo de batería.'),
(390, 'EV-A-0000272', 'ACTUALIZACION', 10, '2026-12-06', '08:50:00', '09:52:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 h 2 min', 'Continúa sin servicio eléctrico.'),
(391, 'EV-F-0000272', 'FINALIZACION', 10, '2026-12-06', '08:50:00', '10:29:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 h 39 min', 'Se restablece servicio en el HUB.'),
(392, 'EV-F-0000272', 'FINALIZACION', 10, '2026-12-06', '08:50:00', '10:29:00', 4, 22, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 h 39 min', 'Se restablece servicio en el HUB.'),
(393, 'EV-F-0000273', 'FINALIZACION', 5, '2026-12-06', '09:51:00', '14:28:00', 4, 15, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '4 h 37 min', 'Soporte NOC: Se restablece el servicio eléctrico.'),
(394, 'EV-I-0000274', 'INICIO', 10, '2026-12-06', '14:49:00', NULL, 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Laborando bajo respaldo de batería.'),
(395, 'EV-A-0000274', 'ACTUALIZACION', 10, '2026-12-06', '14:49:00', '16:26:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '1 h 37 min', 'Se restableció el servicio electrico en el hub'),
(396, 'EV-F-0000274', 'FINALIZACION', 10, '2026-12-06', '14:49:00', '22:32:00', 4, 18, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '7 h 43 min', 'origen electrico'),
(397, 'EV-I-0000275', 'INICIO', 1, '2026-12-07', '08:19:00', NULL, 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta afectación eléctrica'),
(398, 'EV-F-0000258', 'FINALIZACION', 1, '2026-12-05', '08:00:00', '08:30:00', 5, 5, NULL, '1', '8', 'H3T1P7N5, H3T1P7N6', '10.936884974898712, -63.89750605462823, 10.937713936037836, -63.89809889992028', 2, 'WM6714, WM14809', '48 h 30 min', 'Visita realizada al abonado: \nWM013978 - 10201432 - EDMUNDO JOSE CARREnO VILLARROEL\nVisita pendiente: \nWM015201 - 19896881 - ALVYS JOSE MARCANO MARIN'),
(399, 'EV-A-0000251', 'ACTUALIZACION', 11, '2026-12-04', '09:53:00', '08:36:00', 7, 10, NULL, '9', '4', 'Z3O9P4N22', '10.969235, -64.177909', NULL, NULL, '70 h 43 min', 'Se mantienen trabajos de actualización de migración de caja NAP por parte de Operaciones'),
(400, 'EV-F-0000276', 'FINALIZACION', 4, '2026-12-07', '12:40:00', '13:00:00', 4, 13, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '20 min', 'Flujo electico restablecido en el HUB'),
(401, 'EV-F-0000275', 'FINALIZACION', 1, '2026-12-07', '08:19:00', '15:04:00', 3, 29, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 h 45 min', 'Se solvento falla eléctrica en el sectorial'),
(402, 'EV-I-0000277', 'INICIO', 4, '2026-12-07', '15:48:00', NULL, NULL, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'Se presenta falla eléctrica en el Nodo Riomar'),
(403, 'EV-I-0000278', 'FINALIZACION', 8, '2026-12-07', '12:58:00', '19:48:00', 4, 17, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '6 hora(s) 50 minuto(s)', '_Servicio restablecido. _'),
(404, 'EV-F-0000277', 'FINALIZACION', 4, '2026-12-07', '15:48:00', '22:50:00', NULL, 30, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '7 h 2 min', 'Origen eléctrico'),
(405, 'EV-I-0000279', 'INICIO', NULL, '2026-12-08', '08:00:00', NULL, 1, 7, NULL, NULL, NULL, NULL, NULL, NULL, NULL, NULL, 'se visualiza reinicio de OLT. Servicios operativos, bajo monitoreo'),
(406, 'EV-F-0000279', 'FINALIZACION', NULL, '2026-12-08', '08:00:00', '08:18:00', 1, 7, NULL, NULL, NULL, NULL, NULL, NULL, NULL, '18 min', 'Se registro reinicio de OLT. servicios operativos.');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `tipos_de_fallas`
--

CREATE TABLE `tipos_de_fallas` (
  `id` int(11) NOT NULL,
  `descripcion` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Volcado de datos para la tabla `tipos_de_fallas`
--

INSERT INTO `tipos_de_fallas` (`id`, `descripcion`) VALUES
(1, 'Afectación OLT'),
(2, 'Avería de Red'),
(3, 'Falla de energía en sectorial (RF)'),
(4, 'Falla eléctrica en el HUB'),
(5, 'LOS Parcial-OLT'),
(6, 'LOS Total-OLT'),
(7, 'Mtto. de Red óptica'),
(8, 'Problemas en NAP');

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `analistas`
--
ALTER TABLE `analistas`
  ADD PRIMARY KEY (`id`);

--
-- Indices de la tabla `equipo_hub_olt`
--
ALTER TABLE `equipo_hub_olt`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `descripcion` (`descripcion`);

--
-- Indices de la tabla `registros`
--
ALTER TABLE `registros`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_registros_analista` (`analista_id`),
  ADD KEY `fk_registros_tipo_falla` (`tipo_falla_id`),
  ADD KEY `fk_registros_equipo` (`equipo_id`);

--
-- Indices de la tabla `tipos_de_fallas`
--
ALTER TABLE `tipos_de_fallas`
  ADD PRIMARY KEY (`id`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `analistas`
--
ALTER TABLE `analistas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=15;

--
-- AUTO_INCREMENT de la tabla `equipo_hub_olt`
--
ALTER TABLE `equipo_hub_olt`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=34;

--
-- AUTO_INCREMENT de la tabla `registros`
--
ALTER TABLE `registros`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=407;

--
-- AUTO_INCREMENT de la tabla `tipos_de_fallas`
--
ALTER TABLE `tipos_de_fallas`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `registros`
--
ALTER TABLE `registros`
  ADD CONSTRAINT `fk_registros_analista` FOREIGN KEY (`analista_id`) REFERENCES `analistas` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_registros_equipo` FOREIGN KEY (`equipo_id`) REFERENCES `equipo_hub_olt` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_registros_tipo_falla` FOREIGN KEY (`tipo_falla_id`) REFERENCES `tipos_de_fallas` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
