<?php

declare(strict_types=1);

namespace Tests\Registration;

use App\Registration\Data\PickupDeliveryRepository;
use App\Registration\Services\PickupDeliveryException;
use PDO;
use PHPUnit\Framework\TestCase;
use Tests\Support\TestDatabase;

final class PickupDeliveryRepositoryTest extends TestCase
{
    public function testDeliversTheCompleteReceivedOrderAndSendsItsConfirmation(): void
    {
        $pdo = TestDatabase::create();
        $this->insertOrder($pdo, 'order-1', 'client-1', 'client@example.com', 'ready_for_pickup');
        $this->insertItem($pdo, 'item-1', 'order-1', 1, 'Coat', "Warm coat\nSize M");
        $this->insertItem($pdo, 'item-2', 'order-1', 2, 'Book', 'Picture book');

        $sent = [];
        $repository = new PickupDeliveryRepository($pdo);
        $result = $repository->deliverByOrderNumber(
            2026,
            12,
            'staff-1',
            static fn (array $order, array $wishes): array => [
                'subject' => 'delivery',
                'html' => json_encode([$order, $wishes], JSON_THROW_ON_ERROR),
                'text' => 'delivery',
            ],
            static function (array $email) use (&$sent): void {
                $sent[] = $email;
            },
        );

        self::assertSame(['deliveryStatus' => 'delivered', 'mailStatus' => 'sent'], [
            'deliveryStatus' => $result['deliveryStatus'],
            'mailStatus' => $result['mailStatus'],
        ]);
        self::assertCount(1, $sent);
        self::assertSame('client@example.com', $sent[0]['recipient']);
        self::assertStringContainsString('12-1', $sent[0]['html_body']);
        self::assertStringContainsString('Warm coat', $sent[0]['html_body']);
        self::assertSame(1, (int) $pdo->query('SELECT COUNT(*) FROM pickup_deliveries')->fetchColumn());
        self::assertSame(2, (int) $pdo->query('SELECT COUNT(*) FROM pickup_delivery_items')->fetchColumn());
        self::assertSame(0, (int) $pdo->query('SELECT COUNT(*) FROM email_queue')->fetchColumn());
    }

    public function testDeliveryIsIdempotentForAnAlreadyDeliveredOrder(): void
    {
        $pdo = TestDatabase::create();
        $this->insertOrder($pdo, 'order-1', 'client-1', 'client@example.com', 'ready_for_pickup');
        $this->insertItem($pdo, 'item-1', 'order-1', 1, 'Coat', 'Warm coat');
        $repository = new PickupDeliveryRepository($pdo);
        $first = $repository->deliverByOrderNumber(2026, 12, 'staff-1', $this->message(...), static function (array $email): void {
        });
        $second = $repository->deliverByOrderNumber(
            2026,
            12,
            'staff-2',
            static function (array $order, array $wishes): array {
                throw new \LogicException('The confirmation must not be rendered twice.');
            },
            static function (array $email): void {
                throw new \LogicException('The confirmation must not be sent twice.');
            },
        );

        self::assertSame($first['deliveryId'], $second['deliveryId']);
        self::assertSame(1, (int) $pdo->query('SELECT COUNT(*) FROM pickup_deliveries')->fetchColumn());
    }

    public function testRejectsAnOrderWithMissingReceivedItemsWithoutWritingHistory(): void
    {
        $pdo = TestDatabase::create();
        $this->insertOrder($pdo, 'order-1', 'client-1', 'client@example.com', 'ready_for_pickup');
        $this->insertItem($pdo, 'item-1', 'order-1', 1, 'Coat', 'Warm coat', 'available', null);

        $this->expectException(PickupDeliveryException::class);
        $this->expectExceptionMessage('PICKUP_NOT_READY');
        (new PickupDeliveryRepository($pdo))->deliverByOrderNumber(2026, 12, 'staff-1', $this->message(...), static function (array $email): void {
        });
    }

    public function testKeepsTheConfirmationQueuedWhenImmediateSendingFails(): void
    {
        $pdo = TestDatabase::create();
        $this->insertOrder($pdo, 'order-1', 'client-1', 'client@example.com', 'ready_for_pickup');
        $this->insertItem($pdo, 'item-1', 'order-1', 1, 'Coat', 'Warm coat');

        $result = (new PickupDeliveryRepository($pdo))->deliverByOrderNumber(
            2026,
            12,
            'staff-1',
            $this->message(...),
            static function (array $email): void {
                throw new \RuntimeException('SMTP failed');
            },
        );

        self::assertSame('pending', $result['mailStatus']);
        self::assertSame(1, (int) $pdo->query('SELECT COUNT(*) FROM email_queue')->fetchColumn());
        self::assertSame(
            'Pickup delivery confirmation failed.',
            $pdo->query('SELECT last_error FROM email_queue')->fetchColumn(),
        );
    }

    public function testAdminUndoCancelsPendingMailAndAllowsASecondDelivery(): void
    {
        $pdo = TestDatabase::create();
        $this->insertOrder($pdo, 'order-1', 'client-1', 'client@example.com', 'ready_for_pickup');
        $this->insertItem($pdo, 'item-1', 'order-1', 1, 'Coat', 'Warm coat');
        $repository = new PickupDeliveryRepository($pdo);

        $repository->deliverByOrderNumber(
            2026,
            12,
            'staff-1',
            $this->message(...),
            static function (array $email): void {
                throw new \RuntimeException('SMTP failed');
            },
        );
        $undo = $repository->undoByOrderNumber(2026, 12, 'staff-2');

        self::assertSame('ready', $undo['deliveryStatus']);
        self::assertSame(0, (int) $pdo->query('SELECT COUNT(*) FROM email_queue')->fetchColumn());
        self::assertSame('staff-2', $pdo->query('SELECT undone_by FROM pickup_deliveries')->fetchColumn());

        $redelivery = $repository->deliverByOrderNumber(
            2026,
            12,
            'staff-1',
            $this->message(...),
            static function (array $email): void {
            },
        );

        self::assertSame('sent', $redelivery['mailStatus']);
        self::assertSame(2, (int) $pdo->query('SELECT COUNT(*) FROM pickup_deliveries')->fetchColumn());
        self::assertSame(1, (int) $pdo->query('SELECT COUNT(*) FROM pickup_deliveries WHERE undone_at IS NULL')->fetchColumn());
        self::assertSame(0, (int) $pdo->query('SELECT COUNT(*) FROM email_queue')->fetchColumn());
    }

    /** @return array{subject: string, html: string, text: string} */
    private function message(array $order, array $wishes): array
    {
        return ['subject' => 'delivery', 'html' => 'html', 'text' => 'text'];
    }

    private function insertOrder(PDO $pdo, string $id, string $userId, string $email, string $status): void
    {
        $pdo->prepare('INSERT INTO users (id, email, password, "group") VALUES (?, ?, ?, ?)')->execute([
            $userId,
            $email,
            'hash',
            'wunschbesteller',
        ]);
        $pdo->prepare(
            'INSERT INTO orders (id, user_id, year, status, order_number) VALUES (?, ?, ?, ?, ?)',
        )->execute([$id, $userId, 2026, $status, 12]);
        $pdo->prepare(
            'INSERT INTO users (id, email, password, "group") VALUES (?, ?, ?, ?)',
        )->execute(['staff-1', 'staff@example.com', 'hash', 'user']);
        $pdo->prepare(
            'INSERT INTO users (id, email, password, "group") VALUES (?, ?, ?, ?)',
        )->execute(['staff-2', 'staff2@example.com', 'hash', 'user']);
    }

    private function insertItem(
        PDO $pdo,
        string $id,
        string $orderId,
        int $number,
        string $title,
        string $description,
        string $fulfillmentStatus = 'received',
        ?string $receivedAt = '2026-12-01 10:00:00',
    ): void {
        $pdo->prepare(
            'INSERT INTO order_items
                (id, order_id, category, original_title, current_title, original_description, current_description,
                 status, publication_status, fulfillment_status, item_number, received_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )->execute([
            $id,
            $orderId,
            'gift',
            $title,
            $title,
            $description,
            $description,
            'approved',
            'approved',
            $fulfillmentStatus,
            $number,
            $receivedAt,
        ]);
    }
}
