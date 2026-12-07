<?php

declare(strict_types=1);

namespace App\Registration\Services;

final class PickupDeliveryException extends \RuntimeException
{
    /** @param array<string, mixed> $details */
    public function __construct(
        string $code,
        public readonly int $httpStatus = 409,
        public readonly array $details = [],
    ) {
        parent::__construct($code);
    }
}
