<?php

declare(strict_types=1);

namespace App\Registration\Data;

use PDO;

final class AdminWishListRepository
{
    public function __construct(private readonly PDO $pdo)
    {
    }

    /** @return list<array{processingYear: int|null, wishNumber: string, title: string, description: string, category: string, fulfiller: string|null, reservedAt: string|null, receivedAt: string|null}> */
    public function find(string $list): array
    {
        $statusCondition = match ($list) {
            'reserved' => "items.fulfillment_status = 'reserved'",
            'open' => "items.fulfillment_status IN ('available', 'pending_confirmation')",
            default => throw new \InvalidArgumentException('Unknown wish list.'),
        };

        $statement = $this->pdo->query(
            "SELECT orders.processing_year, orders.order_number, items.item_number,
                    items.current_title, items.current_description, items.category,
                    items.fulfiller_email, items.reserved_at, items.received_at
             FROM orders
             INNER JOIN order_items items ON items.order_id = orders.id
             WHERE orders.status = 'definitive'
               AND items.publication_status = 'approved'
               AND {$statusCondition}
               AND items.received_at IS NULL
             ORDER BY orders.processing_year, orders.order_number, items.item_number",
        );

        return array_map(static fn (array $row): array => [
            'processingYear' => $row['processing_year'] === null ? null : (int) $row['processing_year'],
            'wishNumber' => (string) $row['order_number'] . '-' . (string) $row['item_number'],
            'title' => (string) $row['current_title'],
            'description' => (string) $row['current_description'],
            'category' => (string) $row['category'],
            'fulfiller' => $row['fulfiller_email'] === null ? null : (string) $row['fulfiller_email'],
            'reservedAt' => $row['reserved_at'],
            'receivedAt' => $row['received_at'],
        ], $statement->fetchAll(PDO::FETCH_ASSOC));
    }
}
