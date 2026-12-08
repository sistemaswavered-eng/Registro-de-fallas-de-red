<?php
declare(strict_types=1);

/**
 * HTTP-aware runtime exception mapped to structured JSON error responses.
 */
class HttpException extends RuntimeException
{
    private int $statusCode;
    private ?string $errorCode;

    /** @var array<string, mixed> */
    private array $details;

    /**
     * @param array<string, mixed> $details
     */
    public function __construct(
        int $statusCode,
        string $message,
        ?string $errorCode = null,
        array $details = [],
        ?Throwable $previous = null
    ) {
        parent::__construct($message, $statusCode, $previous);
        $this->statusCode = $statusCode;
        $this->errorCode = $errorCode;
        $this->details = $details;
    }

    public function getStatusCode(): int
    {
        return $this->statusCode;
    }

    public function getErrorCode(): ?string
    {
        return $this->errorCode;
    }

    /**
     * @return array<string, mixed>
     */
    public function getDetails(): array
    {
        return $this->details;
    }
}
