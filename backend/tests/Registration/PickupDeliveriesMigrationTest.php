<?php

declare(strict_types=1);

namespace Tests\Registration;

use PDO;
use PDOException;
use Phinx\Db\Adapter\SQLiteAdapter;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../../../db/migrations/20261207120000_create_pickup_deliveries.php';

final class PickupDeliveriesMigrationTest extends TestCase
{
    public function testMigrationCreatesAuditableDeliveryHistoryWithoutChangingExistingData(): void
    {
        $pdo = $this->database();
        $adminId = 'admin';
        $orderId = 'order';
        $itemId = 'item';

        $this->createBaseSchema($pdo);
        $pdo->exec("INSERT INTO users (id, email, `group`) VALUES ('$adminId', 'admin@example.invalid', 'admin')");
        $pdo->exec("INSERT INTO orders (id, user_id, year, status) VALUES ('$orderId', '$adminId', 2026, 'ready_for_pickup')");
        $pdo->exec("INSERT INTO order_items (id, order_id, fulfillment_status) VALUES ('$itemId', '$orderId', 'received')");
        $beforeOrder = $pdo->query('SELECT * FROM orders')->fetchAll();
        $beforeItem = $pdo->query('SELECT * FROM order_items')->fetchAll();

        $migration = $this->migration($pdo);
        $migration->change();

        self::assertTrue($migration->getAdapter()->hasTable('pickup_deliveries'));
        self::assertTrue($migration->getAdapter()->hasTable('pickup_delivery_items'));
        self::assertSame($beforeOrder, $pdo->query('SELECT * FROM orders')->fetchAll());
        self::assertSame($beforeItem, $pdo->query('SELECT * FROM order_items')->fetchAll());

        $deliveryId = 'delivery';
        $pdo->prepare(
            'INSERT INTO pickup_deliveries (id, order_id, confirmed_by) VALUES (?, ?, ?)',
        )->execute([$deliveryId, $orderId, $adminId]);
        $pdo->prepare(
            'INSERT INTO pickup_delivery_items (id, pickup_delivery_id, order_item_id) VALUES (?, ?, ?)',
        )->execute(['delivery-item', $deliveryId, $itemId]);

        $delivery = $pdo->query('SELECT * FROM pickup_deliveries')->fetch();
        self::assertSame($orderId, $delivery['order_id']);
        self::assertSame($adminId, $delivery['confirmed_by']);
        self::assertNull($delivery['undone_at']);
        self::assertNull($delivery['undone_by']);
        self::assertSame(1, (int) $pdo->query('SELECT COUNT(*) FROM pickup_delivery_items')->fetchColumn());
    }

    public function testASecondDeliveryCanBeRecordedAfterTheFirstWasUndone(): void
    {
        $pdo = $this->database();
        $userId = 'user';
        $orderId = 'order';

        $this->createBaseSchema($pdo);
        $pdo->exec("INSERT INTO users (id, email, `group`) VALUES ('$userId', 'user@example.invalid', 'user')");
        $pdo->exec("INSERT INTO orders (id, user_id, year, status) VALUES ('$orderId', '$userId', 2026, 'ready_for_pickup')");
        $this->migration($pdo)->change();

        $insert = $pdo->prepare(
            'INSERT INTO pickup_deliveries (id, order_id, confirmed_by, undone_at, undone_by)
             VALUES (?, ?, ?, ?, ?)',
        );
        $insert->execute(['first', $orderId, $userId, '2026-12-07 12:00:00', $userId]);
        $insert->execute(['second', $orderId, $userId, null, null]);

        self::assertSame(2, (int) $pdo->query('SELECT COUNT(*) FROM pickup_deliveries')->fetchColumn());
        self::assertSame(1, (int) $pdo->query('SELECT COUNT(*) FROM pickup_deliveries WHERE undone_at IS NULL')->fetchColumn());
    }

    public function testDeliveryItemCannotBeRecordedTwiceForTheSameDelivery(): void
    {
        $pdo = $this->database();
        $adminId = 'admin';
        $orderId = 'order';
        $itemId = 'item';

        $this->createBaseSchema($pdo);
        $pdo->exec("INSERT INTO users (id, email, `group`) VALUES ('$adminId', 'admin@example.invalid', 'admin')");
        $pdo->exec("INSERT INTO orders (id, user_id, year, status) VALUES ('$orderId', '$adminId', 2026, 'ready_for_pickup')");
        $pdo->exec("INSERT INTO order_items (id, order_id, fulfillment_status) VALUES ('$itemId', '$orderId', 'received')");
        $this->migration($pdo)->change();
        $pdo->exec("INSERT INTO pickup_deliveries (id, order_id, confirmed_by) VALUES ('delivery', '$orderId', '$adminId')");
        $pdo->exec("INSERT INTO pickup_delivery_items (id, pickup_delivery_id, order_item_id) VALUES ('first', 'delivery', '$itemId')");

        $this->expectException(PDOException::class);
        $pdo->exec("INSERT INTO pickup_delivery_items (id, pickup_delivery_id, order_item_id) VALUES ('second', 'delivery', '$itemId')");
    }

    private function database(): PDO
    {
        $pdo = new PDO('sqlite::memory:');
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $pdo->exec('PRAGMA foreign_keys = ON');

        return $pdo;
    }

    private function createBaseSchema(PDO $pdo): void
    {
        $pdo->exec(
            'CREATE TABLE users (
                id VARCHAR(36) PRIMARY KEY,
                email VARCHAR(254) NOT NULL,
                "group" VARCHAR(50) NOT NULL
            )',
        );
        $pdo->exec(
            'CREATE TABLE orders (
                id VARCHAR(36) PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL,
                year INTEGER NOT NULL,
                status VARCHAR(50) NOT NULL
            )',
        );
        $pdo->exec(
            'CREATE TABLE order_items (
                id VARCHAR(36) PRIMARY KEY,
                order_id VARCHAR(36) NOT NULL,
                fulfillment_status VARCHAR(50) NOT NULL
            )',
        );
    }

    private function migration(PDO $pdo): \CreatePickupDeliveries
    {
        $adapter = new SQLiteAdapter(['adapter' => 'sqlite']);
        $adapter->setConnection($pdo);
        $migration = new \CreatePickupDeliveries('test', 20261207120000);
        $migration->setAdapter($adapter);
        $migration->setMigratingUp(true);

        return $migration;
    }
}
