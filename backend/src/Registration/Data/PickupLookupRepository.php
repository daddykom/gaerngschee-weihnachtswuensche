<?php

declare(strict_types=1);

namespace App\Registration\Data;

use PDO;

final class PickupLookupRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    /** @return array<string, mixed>|null */
    public function findByOrderNumber(int $year, int $orderNumber): ?array
    {
        return $this->find(
            'orders.year = :year AND orders.order_number = :order_number',
            ['year' => $year, 'order_number' => $orderNumber],
        );
    }

    /** @return array<string, mixed>|null */
    public function findByToken(string $token): ?array
    {
        return $this->find(
            'orders.pickup_token_hash = :token_hash',
            ['token_hash' => hash('sha256', $token)],
        );
    }

    /** @param array<string, int|string> $parameters */
    private function find(string $condition, array $parameters): ?array
    {
        $statement = $this->pdo->prepare(
            "SELECT orders.id, orders.user_id, orders.year, orders.order_number, orders.status,
                    users.email AS client_email,
                    CASE WHEN EXISTS (
                        SELECT 1 FROM pickup_deliveries
                        WHERE pickup_deliveries.order_id = orders.id
                          AND pickup_deliveries.undone_at IS NULL
                    ) THEN 'delivered' ELSE 'ready' END AS delivery_status
             FROM orders
             INNER JOIN users ON users.id = orders.user_id
             WHERE $condition
             LIMIT 1",
        );
        $statement->execute($parameters);
        $order = $statement->fetch();
        if (!is_array($order)) {
            return null;
        }

        $items = $this->pdo->prepare(
            'SELECT id, item_number, category, current_title, current_description,
                    publication_status, fulfillment_status, received_at
             FROM order_items WHERE order_id = :order_id ORDER BY item_number, id',
        );
        $items->execute(['order_id' => $order['id']]);

        return [
            'clientEmail' => (string) $order['client_email'],
            'order' => [
                'id' => (string) $order['id'],
                'year' => (int) $order['year'],
                'orderNumber' => $order['order_number'] === null ? null : (int) $order['order_number'],
                'status' => (string) $order['status'],
                'deliveryStatus' => (string) $order['delivery_status'],
                'items' => array_map(static fn (array $item): array => [
                    'id' => (string) $item['id'],
                    'itemNumber' => $item['item_number'] === null ? null : (int) $item['item_number'],
                    'category' => (string) $item['category'],
                    'currentTitle' => (string) $item['current_title'],
                    'currentDescription' => (string) $item['current_description'],
                    'publicationStatus' => (string) $item['publication_status'],
                    'fulfillmentStatus' => (string) $item['fulfillment_status'],
                    'receivedAt' => $item['received_at'],
                ], $items->fetchAll()),
            ],
        ];
    }
}
