<?php
declare(strict_types=1);

/**
 * Lightweight PHP 8.2 test runner for NOC backend tests.
 * Discovers *Test.php files in this directory and executes registered tests.
 */

/** @var array<int, array{file: string, name: string, fn: callable}> */
$GLOBALS['__noc_tests'] = [];
$GLOBALS['__noc_current_test_file'] = '';

if (!function_exists('test')) {
    function test(string $name, callable $fn): void
    {
        $GLOBALS['__noc_tests'][] = [
            'file' => (string) ($GLOBALS['__noc_current_test_file'] ?? ''),
            'name' => $name,
            'fn' => $fn,
        ];
    }
}

if (!function_exists('assertTrue')) {
    function assertTrue(mixed $condition, string $message = ''): void
    {
        if ($condition !== true) {
            $detail = $message !== '' ? $message : 'Expected true, got ' . var_export($condition, true);
            throw new AssertionError($detail);
        }
    }
}

if (!function_exists('assertFalse')) {
    function assertFalse(mixed $condition, string $message = ''): void
    {
        if ($condition !== false) {
            $detail = $message !== '' ? $message : 'Expected false, got ' . var_export($condition, true);
            throw new AssertionError($detail);
        }
    }
}

if (!function_exists('assertSame')) {
    function assertSame(mixed $expected, mixed $actual, string $message = ''): void
    {
        if ($expected !== $actual) {
            $prefix = $message !== '' ? $message . ' — ' : '';
            throw new AssertionError(
                $prefix . 'Expected ' . var_export($expected, true) . ', got ' . var_export($actual, true)
            );
        }
    }
}

if (!function_exists('assertEquals')) {
    function assertEquals(mixed $expected, mixed $actual, string $message = ''): void
    {
        if ($expected != $actual) {
            $prefix = $message !== '' ? $message . ' — ' : '';
            throw new AssertionError(
                $prefix . 'Expected ' . var_export($expected, true) . ', got ' . var_export($actual, true)
            );
        }
    }
}

if (!function_exists('assertNull')) {
    function assertNull(mixed $actual, string $message = ''): void
    {
        if ($actual !== null) {
            $prefix = $message !== '' ? $message . ' — ' : '';
            throw new AssertionError($prefix . 'Expected null, got ' . var_export($actual, true));
        }
    }
}

if (!function_exists('assertNotNull')) {
    function assertNotNull(mixed $actual, string $message = ''): void
    {
        if ($actual === null) {
            $prefix = $message !== '' ? $message . ' — ' : '';
            throw new AssertionError($prefix . 'Expected non-null value, got null');
        }
    }
}

if (!function_exists('assertArrayHasKey')) {
    function assertArrayHasKey(int|string $key, array $array, string $message = ''): void
    {
        if (!array_key_exists($key, $array)) {
            $prefix = $message !== '' ? $message . ' — ' : '';
            throw new AssertionError($prefix . 'Expected array key ' . var_export($key, true) . ' to exist');
        }
    }
}

if (!function_exists('assertArrayNotHasKey')) {
    function assertArrayNotHasKey(int|string $key, array $array, string $message = ''): void
    {
        if (array_key_exists($key, $array)) {
            $prefix = $message !== '' ? $message . ' — ' : '';
            throw new AssertionError($prefix . 'Expected array key ' . var_export($key, true) . ' to be omitted');
        }
    }
}

if (!function_exists('assertStringContains')) {
    function assertStringContains(string $needle, string $haystack, string $message = ''): void
    {
        if (!str_contains($haystack, $needle)) {
            $prefix = $message !== '' ? $message . ' — ' : '';
            throw new AssertionError(
                $prefix . 'Expected string ' . var_export($haystack, true) . ' to contain ' . var_export($needle, true)
            );
        }
    }
}

if (!function_exists('assertThrows')) {
    function assertThrows(string $expectedClass, callable $fn, ?string $messageContains = null): Throwable
    {
        try {
            $fn();
        } catch (Throwable $e) {
            if (!is_a($e, $expectedClass)) {
                throw new AssertionError(
                    'Expected exception of type ' . $expectedClass . ', got ' . $e::class . ': ' . $e->getMessage(),
                    0,
                    $e
                );
            }
            if ($messageContains !== null && !str_contains($e->getMessage(), $messageContains)) {
                throw new AssertionError(
                    'Expected exception message to contain ' . var_export($messageContains, true)
                    . ', got ' . var_export($e->getMessage(), true),
                    0,
                    $e
                );
            }
            return $e;
        }

        throw new AssertionError('Expected exception of type ' . $expectedClass . ', but nothing was thrown');
    }
}

if (PHP_SAPI === 'cli' && realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === realpath(__FILE__)) {
    $filter = $argv[1] ?? null;
    $testFiles = glob(__DIR__ . '/*Test.php') ?: [];
    sort($testFiles);

    if ($testFiles === []) {
        fwrite(STDERR, "No *Test.php files found in " . __DIR__ . PHP_EOL);
        exit(1);
    }

    foreach ($testFiles as $file) {
        if ($filter !== null && $filter !== '' && !str_contains(basename($file), $filter)) {
            continue;
        }
        $GLOBALS['__noc_current_test_file'] = basename($file);
        require_once $file;
    }

    $tests = $GLOBALS['__noc_tests'];
    if ($tests === []) {
        fwrite(STDERR, "No tests registered." . PHP_EOL);
        exit(1);
    }

    $passed = 0;
    $failed = 0;
    $currentFile = '';

    foreach ($tests as $entry) {
        if ($entry['file'] !== $currentFile) {
            $currentFile = $entry['file'];
            echo "▶ {$currentFile}" . PHP_EOL;
        }
        try {
            ($entry['fn'])();
            $passed++;
            echo "  ✔ {$entry['name']}" . PHP_EOL;
        } catch (Throwable $e) {
            $failed++;
            echo "  ✖ {$entry['name']}" . PHP_EOL;
            echo "    " . $e::class . ': ' . $e->getMessage() . " ({$e->getFile()}:{$e->getLine()})" . PHP_EOL;
        }
    }

    $total = $passed + $failed;
    echo PHP_EOL . "Summary: {$passed}/{$total} passed, {$failed} failed." . PHP_EOL;

    exit($failed === 0 ? 0 : 1);
}
