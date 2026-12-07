<?php

declare(strict_types=1);

namespace App\Shared\Mail;

use App\Registration\Services\AnmeldungMailVariant;

interface EmailSenderInterface
{
    /** @param array<string, mixed> $wish */
    public function renderFulfillerReleased(array $wish): array;

    public function sendAnmeldung(
        string $recipient,
        AnmeldungMailVariant $variant,
        string $locale = 'de',
        ?string $loginUrl = null,
        ?array $wish = null,
        ?int $campaignYear = null,
    ): void;

    /** @param array<string, mixed> $wish @param array<string, mixed> $handover */
    public function renderFulfillerReservationConfirmation(
        array $wish,
        array $handover,
        string $locale = 'de',
    ): array;

    /** @param list<array<string, string>> $wishes @param array<string, string> $handover */
    public function renderFulfillerReminder(array $wishes, array $handover, string $locale = 'de'): array;

    public function sendUserCreated(string $recipient, string $temporaryPassword): void;

    public function sendUserEmailChanged(string $recipient): void;

    public function sendPasswordReset(string $recipient, string $resetUrl): void;

    /** @param array<string, mixed> $order */
    public function sendOrderConfirmation(string $recipient, array $order): void;

    /** @param array<string, mixed> $order */
    public function renderOrderConfirmation(array $order, string $mailStatus): array;

    /** @param array{year: int, orderNumber: int} $order @param list<array{wishNumber: string, title: string, currentDescription: string}> $wishes */
    public function renderPickupDeliveryNotification(array $order, array $wishes): array;

    public function sendStoredEmail(string $recipient, string $subject, string $html, string $text): void;
}
