<?php
declare(strict_types=1);

/**
 * Loads API configuration with precedence: environment variables -> local config file -> XAMPP defaults.
 */
final class Config
{
    /**
     * @return array{
     *   db_host: string,
     *   db_port: int,
     *   db_name: string,
     *   db_user: string,
     *   db_pass: string,
     *   db_charset: string,
     *   timezone: string,
     *   cors_allowed_origins: array<int, string>,
     *   cierres_json_path: string
     * }
     */
    public static function load(?string $localConfigPath = null): array
    {
        $config = [
            'db_host' => '127.0.0.1',
            'db_port' => 3306,
            'db_name' => 'registros_noc',
            'db_user' => 'root',
            'db_pass' => '',
            'db_charset' => 'utf8mb4',
            'timezone' => 'America/Caracas',
            'cors_allowed_origins' => ['*'],
            'cierres_json_path' => dirname(__DIR__) . '/data/cierres_jornada.json',
        ];

        $configPath = $localConfigPath ?? dirname(__DIR__) . '/config.local.php';
        if ($configPath !== '' && is_file($configPath)) {
            $loaded = require $configPath;
            if (is_array($loaded)) {
                $config = array_merge($config, $loaded);
            }
        }

        $envStringKeys = [
            'DB_HOST' => 'db_host',
            'DB_NAME' => 'db_name',
            'DB_USER' => 'db_user',
            'APP_TIMEZONE' => 'timezone',
        ];
        foreach ($envStringKeys as $envKey => $configKey) {
            $val = self::readEnv($envKey);
            if ($val !== null && trim($val) !== '') {
                $config[$configKey] = trim($val);
            }
        }

        $dbPortEnv = self::readEnv('DB_PORT');
        if ($dbPortEnv !== null && trim($dbPortEnv) !== '') {
            $port = (int) trim($dbPortEnv);
            if ($port > 0) {
                $config['db_port'] = $port;
            }
        }

        $dbPassEnv = self::readEnv('DB_PASS');
        if ($dbPassEnv !== null) {
            $config['db_pass'] = $dbPassEnv;
        }

        $corsEnv = self::readEnv('CORS_ALLOWED_ORIGINS');
        if ($corsEnv !== null) {
            $config['cors_allowed_origins'] = self::normalizeOrigins($corsEnv);
        }

        $cierresJsonEnv = self::readEnv('CIERRES_JSON_PATH');
        if ($cierresJsonEnv !== null) {
            $config['cierres_json_path'] = trim($cierresJsonEnv);
        }

        $config['db_host'] = (string) $config['db_host'];
        $config['db_port'] = (int) $config['db_port'];
        $config['db_name'] = (string) $config['db_name'];
        $config['db_user'] = (string) $config['db_user'];
        $config['db_pass'] = (string) $config['db_pass'];
        $config['db_charset'] = (string) $config['db_charset'];
        $config['timezone'] = (string) $config['timezone'];
        $config['cors_allowed_origins'] = self::normalizeOrigins($config['cors_allowed_origins']);
        $config['cierres_json_path'] = trim((string) ($config['cierres_json_path'] ?? ''));

        return $config;
    }

    private static function readEnv(string $name): ?string
    {
        $val = getenv($name);
        if ($val !== false) {
            return (string) $val;
        }
        if (array_key_exists($name, $_ENV)) {
            return (string) $_ENV[$name];
        }
        if (array_key_exists($name, $_SERVER)) {
            return (string) $_SERVER[$name];
        }
        return null;
    }

    /**
     * @return array<int, string>
     */
    private static function normalizeOrigins(mixed $value): array
    {
        $items = is_string($value) ? explode(',', $value) : (is_array($value) ? $value : []);
        $normalized = [];
        foreach ($items as $item) {
            $trimmed = trim((string) $item);
            if ($trimmed !== '') {
                $normalized[] = $trimmed;
            }
        }
        return array_values(array_unique($normalized));
    }
}
