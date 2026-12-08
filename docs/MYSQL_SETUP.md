# Guía de Despliegue XAMPP / MySQL (y Frontend Opcional en Cloudflare Workers)

Esta guía describe cómo desplegar el sistema **Registro de Fallas de Red (NOC)** sobre **XAMPP (Apache + PHP 8.2 + MariaDB/MySQL)** y, de forma opcional, cómo conectar un frontend estático alojado en **Cloudflare Workers**.

---

## 1. Importar la base de datos base (`database/registros_noc.sql`)

El volcado `database/registros_noc.sql` contiene las **4 tablas base** (`analistas`, `equipo_hub_olt`, `registros`, `tipos_de_fallas`) y los **406 registros iniciales**, sin sentencia `CREATE DATABASE`. Crea primero la base de datos `registros_noc` con cotejamiento `utf8mb4_unicode_ci` y luego importa el archivo.

### Opción A: phpMyAdmin (XAMPP)
1. Inicia **Apache** y **MySQL** desde el panel de control de XAMPP.
2. Abre `http://localhost/phpmyadmin`.
3. Crea una nueva base de datos llamada `registros_noc` con cotejamiento `utf8mb4_unicode_ci`.
4. Selecciona `registros_noc`, ve a la pestaña **Importar**, elige `database/registros_noc.sql` y haz clic en **Importar**.

### Opción B: Línea de comandos (`mysql` CLI en Windows PowerShell)
```powershell
C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS registros_noc CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root registros_noc < database\registros_noc.sql"
```

---

## 2. Colocar el proyecto en XAMPP, `mod_rewrite` y configuración

1. **Copiar o enlazar el proyecto** en `C:\xampp\htdocs\<carpeta>` (por ejemplo, `C:\xampp\htdocs\registro-fallas`).
2. **Verificar `mod_rewrite` y `.htaccess` en Apache** (`C:\xampp\apache\conf\httpd.conf`):
   - Asegúrate de que la línea `LoadModule rewrite_module modules/mod_rewrite.so` esté descomentada.
   - En el bloque `<Directory "C:/xampp/htdocs">` verifica que `AllowOverride All` esté habilitado para que `.htaccess` y `api/.htaccess` funcionen (enrutamiento REST de `api/` y bloqueo de acceso HTTP a `api/src/`, `api/config*.php`, `database/`, `tests/`, `scripts/` y `docs/`).
   - Reinicia Apache si modificaste `httpd.conf`.
3. **Configuración de la API PHP (`api/config.local.php` o variables de entorno)**:
   - Por defecto, `api/src/Config.php` usa los valores estándar de XAMPP (`127.0.0.1:3306`, BD `registros_noc`, usuario `root`, contraseña vacía, `utf8mb4`, zona horaria `America/Caracas`, `cors_allowed_origins => ['*']`).
   - Si necesitas credenciales personalizadas, copia `api/config.example.php` como `api/config.local.php` y ajusta los valores (nunca subas `api/config.local.php` al repositorio):
     ```php
     <?php
     return [
         'db_host' => '127.0.0.1',
         'db_port' => 3306,
         'db_name' => 'registros_noc',
         'db_user' => 'root',
         'db_pass' => '',
         'db_charset' => 'utf8mb4',
         'timezone' => 'America/Caracas',
         'cors_allowed_origins' => ['*'],
     ];
     ```
   - Alternativamente, puedes sobrescribirlos mediante variables de entorno (tienen mayor precedencia que `config.local.php`): `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `APP_TIMEZONE`, `CORS_ALLOWED_ORIGINS` (separados por coma).

---

## 3. Verificación rápida de la API y del sitio

Con Apache y MySQL activos, prueba la aplicación en `http://localhost/<carpeta>/` (el frontend usa la ruta relativa `api` por defecto, compatible tanto con la raíz del servidor como con subcarpetas).

Puedes verificar los endpoints REST directamente desde PowerShell o el navegador:

```powershell
# Estado de conexión y capacidades detectadas del esquema
Invoke-RestMethod http://localhost/<carpeta>/api/health

# Catálogos (analistas, equipos/OLT y tipos de falla)
Invoke-RestMethod http://localhost/<carpeta>/api/catalogs

# Listado paginado/filtrado de registros de fallas
Invoke-RestMethod http://localhost/<carpeta>/api/registros
```

Respuestas esperadas:
- `GET api/health`: `{"ok":true,"database":"connected","capabilities":{...}}`
- `GET api/catalogs`: `{"ok":true,"data":{"analistas":[...],"equipos":[...],"tiposFalla":[...]}}`
- `GET api/registros`: `{"ok":true,"data":[...],"maxId":...,"totalCount":...}`

También puedes verificar el suite de pruebas PHP sin tocar la BD de producción ejecutando:
```powershell
C:\xampp\php\php.exe tests/php/run.php
```

---

## 4. Migraciones SQL opcionales (`database/migrations/`)

La API inspecciona dinámicamente el esquema (`SchemaInspector`) y funciona **antes y después** de aplicar las migraciones. Cuando desees habilitar persistencia completa de las funcionalidades extendidas, ejecuta los scripts en orden sobre `registros_noc`:

1. **`database/migrations/001_enhancements.sql`**:
   - Agrega en `registros`: `fecha_accion`, `acciones`, `created_at`, `client_uid` (con índice único `uq_registros_client_uid` para deduplicación idempotente), amplía `coordenadas` a `TEXT` y añade índices (`idx_registros_id_evento`, `idx_registros_fecha_estado`).
   - Crea la tabla `cierres_jornada` para persistir cierres de jornada.
   - Crea e inicializa `correlativo_secuencia` para asignación atómica de correlativos (`GET api/next-id` y creación de eventos).
2. **`database/migrations/002_seed_extra_catalogs.sql`**:
   - Inserta de forma idempotente (`INSERT IGNORE`) los equipos adicionales en `equipo_hub_olt`.

### Ejecución por CLI (Windows PowerShell)
```powershell
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root registros_noc < database\migrations\001_enhancements.sql"
cmd /c "C:\xampp\mysql\bin\mysql.exe -u root registros_noc < database\migrations\002_seed_extra_catalogs.sql"
```
Tras aplicarlas, `GET api/health` reflejará en `capabilities` los campos y tablas habilitadas en `true`.

---

## 5. Conectar un frontend alojado en Cloudflare Workers

El comando de empaquetado genera `dist/` únicamente con activos públicos estáticos (`index.html`, `_headers`, `css/`, `js/`), excluyendo `api/`, `database/`, `.htaccess` y archivos de desarrollo:

```powershell
node scripts/build-dist.mjs
```

Para servir solo el frontend en Cloudflare Workers conectándose a tu backend PHP/MySQL:

1. **Exponer la API PHP por HTTPS público** (por ejemplo `https://api-noc.tudominio.com/registro-fallas/api`).
2. **Restringir CORS en el backend** editando `api/config.local.php` (o la variable `CORS_ALLOWED_ORIGINS`):
   ```php
   'cors_allowed_origins' => ['https://tu-frontend.workers.dev'],
   ```
3. **Configurar la URL en el frontend**:
   - Abre el panel **"Configuración de conexión API MySQL"** en la interfaz web (`#cfgApiBase`).
   - Ingresa la URL pública de la API (sin barra final, por ejemplo `https://api-noc.tudominio.com/registro-fallas/api`) y haz clic en **Guardar conexión**.
   - El frontend guardará la URL en `localStorage` y comenzará a consumir la API remota mediante CORS.
