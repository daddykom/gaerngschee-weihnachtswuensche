<?php

declare(strict_types=1);

namespace App\Registration\Data;

use App\Registration\Services\PickupDeliveryException;
use App\Shared\Mail\EmailQueueRepository;
use PDO;

final class PickupDeliveryRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    /**
     * @param callable(array{year: int, orderNumber: int}, list<array{wishNumber: string, title: string, currentDescription: string}>): array{subject: string, html: string, text: string} $render
     * @param callable(array<string, mixed>): void $send
     * @return array{deliveryStatus: string, mailStatus: string, deliveryId: string|null}
     */
    public function deliverByOrderNumber(
        int $year,
        int $orderNumber,
        string $confirmedBy,
        callable $render,
        callable $send,
    ): array {
        return $this->deliver(
            'orders.year = :year AND orders.order_number = :order_number',
            ['year' => $year, 'order_number' => $orderNumber],
            $confirmedBy,
            $render,
            $send,
        );
    }

    /**
     * @param callable(array{year: int, orderNumber: int}, list<array{wishNumber: string, title: string, currentDescription: string}>): array{subject: string, html: string, text: string} $render
     * @param callable(array<string, mixed>): void $send
     * @return array{deliveryStatus: string, mailStatus: string, deliveryId: string|null}
     */
    public function deliverByToken(
        string $token,
        string $confirmedBy,
        callable $render,
        callable $send,
    ): array {
        return $this->deliver(
            'orders.pickup_token_hash = :token_hash',
            ['token_hash' => hash('sha256', $token)],
            $confirmedBy,
            $render,
            $send,
        );
    }

    /** @return array{deliveryStatus: string, deliveryId: string} */
    public function undoByOrderNumber(int $year, int $orderNumber, string $undoneBy): array
    {
        return $this->undo(
            'orders.year = :year AND orders.order_number = :order_number',
            ['year' => $year, 'order_number' => $orderNumber],
            $undoneBy,
        );
    }

    /** @return array{deliveryStatus: string, deliveryId: string} */
    public function undoByToken(string $token, string $undoneBy): array
    {
        return $this->undo(
            'orders.pickup_token_hash = :token_hash',
            ['token_hash' => hash('sha256', $token)],
            $undoneBy,
        );
    }

    /**
     * @param array<string, int|string> $parameters
     * @param callable(array{year: int, orderNumber: int}, list<array{wishNumber: string, title: string, currentDescription: string}>): array{subject: string, html: string, text: string} $render
     * @param callable(array<string, mixed>): void $send
     * @return array{deliveryStatus: string, mailStatus: string, deliveryId: string|null}
     */
    private function deliver(
        string $condition,
        array $parameters,
        string $confirmedBy,
        callable $render,
        callable $send,
    ): array {
        $this->pdo->beginTransaction();
        try {
            $orderStatement = $this->pdo->prepare(
                "SELECT orders.id, orders.year, orders.order_number, orders.status, users.email
                 FROM orders
                 INNER JOIN users ON users.id = orders.user_id
                 WHERE $condition
                 LIMIT 1" . $this->lockSuffix(),
            );
            $orderStatement->execute($parameters);
            $order = $orderStatement->fetch();
            if (!is_array($order) || $order['order_number'] === null) {
                throw new PickupDeliveryException('PICKUP_NOT_FOUND', 404);
            }

            $activeDelivery = $this->pdo->prepare(
                'SELECT id FROM pickup_deliveries WHERE order_id = ? AND undone_at IS NULL LIMIT 1',
            );
            $activeDelivery->execute([$order['id']]);
            $activeDeliveryId = $activeDelivery->fetchColumn();
            if (is_string($activeDeliveryId)) {
                $this->pdo->commit();
                return ['deliveryStatus' => 'delivered', 'mailStatus' => 'sent', 'deliveryId' => $activeDeliveryId];
            }

            $itemsStatement = $this->pdo->prepare(
                'SELECT id, item_number, publication_status, fulfillment_status, received_at,
                        current_title, current_description
                 FROM order_items WHERE order_id = ? ORDER BY item_number, id' . $this->lockSuffix(),
            );
            $itemsStatement->execute([$order['id']]);
            $items = $itemsStatement->fetchAll();
            $requiredItems = array_values(array_filter(
                $items,
                static fn (array $item): bool => $item['publication_status'] === 'approved',
            ));
            if ($requiredItems === []) {
                throw new PickupDeliveryException('PICKUP_NOT_READY', 409);
            }

            $missing = array_filter(
                $requiredItems,
                static fn (array $item): bool => !in_array($item['fulfillment_status'], ['received', 'completed'], true)
                    || $item['received_at'] === null,
            );
            if ($missing !== []) {
                throw new PickupDeliveryException('PICKUP_NOT_READY', 409);
            }

            if ((string) $order['status'] !== 'ready_for_pickup') {
                throw new PickupDeliveryException('PICKUP_NOT_READY', 409);
            }

            $wishes = [];
            foreach ($requiredItems as $item) {
                if ($item['item_number'] === null) {
                    throw new PickupDeliveryException('PICKUP_NOT_READY', 409);
                }
                $wishes[] = [
                    'wishNumber' => (string) $order['order_number'] . '-' . (string) $item['item_number'],
                    'title' => (string) $item['current_title'],
                    'currentDescription' => (string) $item['current_description'],
                ];
            }

            $deliveryId = $this->uuid();
            $message = $render([
                'year' => (int) $order['year'],
                'orderNumber' => (int) $order['order_number'],
            ], $wishes);
            $this->pdo->prepare(
                'INSERT INTO pickup_deliveries (id, order_id, confirmed_by) VALUES (?, ?, ?)',
            )->execute([$deliveryId, $order['id'], $confirmedBy]);
            $itemInsert = $this->pdo->prepare(
                'INSERT INTO pickup_delivery_items (id, pickup_delivery_id, order_item_id) VALUES (?, ?, ?)',
            );
            foreach ($requiredItems as $item) {
                $itemInsert->execute([$this->uuid(), $deliveryId, $item['id']]);
            }
            (new EmailQueueRepository($this->pdo))->enqueue(
                'pickup_delivery',
                $deliveryId,
                'delivery_confirmation',
                (string) $order['email'],
                $message,
                '',
            );
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }

        $mailStatus = 'pending';
        $pending = $this->pdo->prepare(
            "SELECT * FROM email_queue
             WHERE reference_type = 'pickup_delivery' AND reference_id = ? AND email_type = 'delivery_confirmation'",
        );
        $pending->execute([$deliveryId]);
        $email = $pending->fetch();
        if (is_array($email)) {
            try {
                $send($email);
                (new EmailQueueRepository($this->pdo))->remove((string) $email['id']);
                $mailStatus = 'sent';
            } catch (\Throwable) {
                (new EmailQueueRepository($this->pdo))->recordFailure((string) $email['id'], 'Pickup delivery confirmation failed.');
            }
        }

        return ['deliveryStatus' => 'delivered', 'mailStatus' => $mailStatus, 'deliveryId' => $deliveryId];
    }

    /**
     * @param array<string, int|string> $parameters
     * @return array{deliveryStatus: string, deliveryId: string}
     */
    private function undo(string $condition, array $parameters, string $undoneBy): array
    {
        $this->pdo->beginTransaction();
        try {
            $orderStatement = $this->pdo->prepare(
                "SELECT orders.id
                 FROM orders
                 WHERE $condition
                 LIMIT 1" . $this->lockSuffix(),
            );
            $orderStatement->execute($parameters);
            $order = $orderStatement->fetch();
            if (!is_array($order)) {
                throw new PickupDeliveryException('PICKUP_NOT_FOUND', 404);
            }

            $deliveryStatement = $this->pdo->prepare(
                'SELECT id FROM pickup_deliveries
                 WHERE order_id = ? AND undone_at IS NULL
                 LIMIT 1' . $this->lockSuffix(),
            );
            $deliveryStatement->execute([$order['id']]);
            $deliveryId = $deliveryStatement->fetchColumn();
            if (!is_string($deliveryId)) {
                throw new PickupDeliveryException('PICKUP_NOT_DELIVERED', 409);
            }

            $this->pdo->prepare(
                'UPDATE pickup_deliveries
                 SET undone_at = CURRENT_TIMESTAMP, undone_by = ?
                 WHERE id = ?',
            )->execute([$undoneBy, $deliveryId]);
            $this->pdo->prepare(
                "DELETE FROM email_queue
                 WHERE reference_type = 'pickup_delivery'
                   AND reference_id = ?
                   AND email_type = 'delivery_confirmation'",
            )->execute([$deliveryId]);
            $this->pdo->commit();

            return ['deliveryStatus' => 'ready', 'deliveryId' => $deliveryId];
        } catch (\Throwable $exception) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $exception;
        }
    }

    private function lockSuffix(): string
    {
        return $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
    }

    private function uuid(): string
    {
        $data = random_bytes(16);
        $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
        $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }
}
