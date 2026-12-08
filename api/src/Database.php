<?php
declare(strict_types=1);

/**
 * PDO connection factory configured for MySQL / MariaDB with native prepared statements.
 */
final class Database
{
    /**
     * @param array<string, mixed> $config
     */
    public static function createPdo(array $config): PDO
    {
        $host = (string) ($config['db_host'] ?? '127.0.0.1');
        $port = (int) ($config['db_port'] ?? 3306);
        $name = (string) ($config['db_name'] ?? 'registros_noc');
        $user = (string) ($config['db_user'] ?? 'root');
        $pass = (string) ($config['db_pass'] ?? '');
        $charset = (string) ($config['db_charset'] ?? 'utf8mb4');

        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $host,
            $port,
            $name,
            $charset
        );

        return new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
}
