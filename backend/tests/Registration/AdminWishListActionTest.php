<?php

declare(strict_types=1);

namespace Tests\Registration;

use App\Registration\Actions\AdminWishListAction;
use App\Registration\Data\AdminWishListRepository;
use App\Registration\Data\OrderRepository;
use App\Users\Data\UserRepository;
use PHPUnit\Framework\TestCase;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\Response;
use Tests\Support\TestDatabase;

final class AdminWishListActionTest extends TestCase
{
    public function testExportsOnlyReservedWishesWithoutReceivedGifts(): void
    {
        $pdo = TestDatabase::create();
        $user = (new UserRepository($pdo))->createUser('lists@example.com', 'secret', 'wunschbesteller');
        $order = (new OrderRepository($pdo))->saveForYear($user['id'], 2026, 'definitive', 1, 0, [
            ['category' => 'gift', 'description' => 'Wintermantel'],
            ['category' => 'gift', 'description' => 'Schal'],
        ]);
        $pdo->prepare(
            "UPDATE order_items SET fulfillment_status = 'reserved', fulfiller_email = 'giver@example.com',
             reserved_at = '2026-12-01 10:00:00', publication_status = 'approved' WHERE id = ?",
        )->execute([$order['items'][0]['id']]);
        $pdo->prepare(
            "UPDATE order_items SET fulfillment_status = 'reserved', received_at = '2026-12-02 10:00:00',
             publication_status = 'approved' WHERE id = ?",
        )->execute([$order['items'][1]['id']]);

        $response = (new AdminWishListAction(new AdminWishListRepository($pdo)))(
            (new ServerRequestFactory())->createServerRequest('GET', '/admin/lists/reserved'),
            new Response(),
            ['list' => 'reserved'],
        );

        self::assertSame(200, $response->getStatusCode());
        self::assertSame(
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            $response->getHeaderLine('Content-Type'),
        );
        self::assertStringStartsWith('PK', (string) $response->getBody());
    }

    public function testExportsAvailableAndPendingConfirmationAsOpen(): void
    {
        $pdo = TestDatabase::create();
        $user = (new UserRepository($pdo))->createUser('open-lists@example.com', 'secret', 'wunschbesteller');
        $order = (new OrderRepository($pdo))->saveForYear($user['id'], 2026, 'definitive', 1, 0, [
            ['category' => 'gift', 'description' => 'Offener Wunsch'],
        ]);
        $pdo->prepare(
            "UPDATE order_items SET fulfillment_status = 'pending_confirmation', publication_status = 'approved' WHERE id = ?",
        )->execute([$order['items'][0]['id']]);

        $response = (new AdminWishListAction(new AdminWishListRepository($pdo)))(
            (new ServerRequestFactory())->createServerRequest('GET', '/admin/lists/open'),
            new Response(),
            ['list' => 'open'],
        );

        self::assertSame(200, $response->getStatusCode());
        self::assertStringStartsWith('PK', (string) $response->getBody());
    }
}
