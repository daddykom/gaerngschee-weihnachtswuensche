<?php

declare(strict_types=1);

namespace Tests\Registration;

use App\Registration\Data\OrderRepository;
use App\Users\Data\UserRepository;
use PHPUnit\Framework\TestCase;
use Tests\Support\TestDatabase;

final class OrderRepositoryTest extends TestCase
{
    public function testSavesOrderItemsWithCategoryAndCurrentValues(): void
    {
        $pdo = TestDatabase::create();
        $user = (new UserRepository($pdo))->createUser('items@example.com', 'secret', 'wunschbesteller');
        $orders = new OrderRepository($pdo);

        $order = $orders->saveForYear(
            $user['id'],
            2026,
            'draft',
            1,
            1,
            [[
                'category' => 'gift',
                'personType' => 'child',
                'personIndex' => 1,
                'description' => 'Ein Geschenk',
                'reason' => 'Das wäre schön.',
            ]],
        );

        self::assertCount(1, $order['items']);
        self::assertSame('gift', $order['items'][0]['category']);
        self::assertSame('child', $order['items'][0]['personType']);
        self::assertSame(1, $order['items'][0]['personIndex']);
        self::assertSame('Ein Geschenk', $order['items'][0]['originalDescription']);
        self::assertSame('Ein Geschenk', $order['items'][0]['currentDescription']);
        self::assertSame('Das wäre schön.', $order['items'][0]['originalReason']);
        self::assertSame('Das wäre schön.', $order['items'][0]['currentReason']);
        self::assertSame('draft', $order['items'][0]['status']);
        self::assertSame('draft', $order['items'][0]['publicationStatus']);

        $submitted = $orders->saveForYear($user['id'], 2026, 'released', 1, 1, [[
            'id' => $order['items'][0]['id'],
            'category' => 'gift',
            'personType' => 'child',
            'personIndex' => 1,
            'description' => 'Ein Geschenk',
        ]]);
        self::assertSame('submitted', $submitted['items'][0]['status']);
        self::assertSame('submitted', $submitted['items'][0]['publicationStatus']);
    }

    public function testAdministrationFiltersByStatusAndCategoryAndSavesApproval(): void
    {
        $pdo = TestDatabase::create();
        $user = (new UserRepository($pdo))->createUser('admin-order@example.com', 'secret', 'wunschbesteller');
        $orders = new OrderRepository($pdo);
        $saved = $orders->saveForYear($user['id'], 2026, 'released', 1, 1, [[
            'category' => 'gift', 'description' => 'Spiel', 'reason' => 'Wunsch',
        ]], null, 'Familientext');

        $filtered = $orders->findForAdministration(['released'], ['gift']);
        self::assertCount(1, $filtered);
        self::assertSame($saved['id'], $filtered[0]['id']);

        $updated = $orders->saveAdministration([
            'id' => $saved['id'],
            'status' => 'definitive',
            'currentText' => 'Korrigierter Text',
            'adminNotes' => 'Geprüft',
            'adultsCount' => 1,
            'childrenCount' => 1,
        ], [[
            'id' => $saved['items'][0]['id'],
            'currentDescription' => 'Korrigiertes Spiel',
            'currentReason' => 'Korrigierter Wunsch',
            'publicationStatus' => 'approved',
            'adminNotes' => null,
        ]]);

        self::assertSame('definitive', $updated['status']);
        self::assertSame(1, $updated['orderNumber']);
        self::assertSame(1, $updated['items'][0]['itemNumber']);
        self::assertSame('Korrigiertes Spiel', $updated['items'][0]['currentDescription']);
        self::assertSame('approved', $updated['items'][0]['publicationStatus']);
        self::assertSame('Spiel', $updated['items'][0]['originalDescription']);
    }

    public function testAdministrationExposesReceivedAtAsReceivedForAnUnreservedWish(): void
    {
        $pdo = TestDatabase::create();
        $user = (new UserRepository($pdo))->createUser('received-admin@example.com', 'secret', 'wunschbesteller');
        $orders = new OrderRepository($pdo);
        $saved = $orders->saveForYear($user['id'], 2026, 'definitive', 1, 0, [[
            'category' => 'gift', 'description' => 'Eingeliefertes Geschenk',
        ]]);
        $pdo->prepare(
            "UPDATE order_items SET fulfillment_status = 'available', received_at = '2026-12-01 10:00:00' WHERE id = ?",
        )->execute([$saved['items'][0]['id']]);

        $adminOrder = $orders->findForAdministration([], []);

        self::assertSame('received', $adminOrder[0]['items'][0]['fulfillmentStatus']);
    }

    public function testAssignsStableNumbersPerCampaignYearOnlyWhenDefinitive(): void
    {
        $pdo = TestDatabase::create();
        $users = new UserRepository($pdo);
        $orders = new OrderRepository($pdo);
        $firstUser = $users->createUser('number-one@example.com', 'secret', 'wunschbesteller');
        $secondUser = $users->createUser('number-two@example.com', 'secret', 'wunschbesteller');

        $first = $orders->saveForYear($firstUser['id'], 2026, 'released', 1, 0, [[
            'category' => 'gift', 'description' => 'Erster Wunsch', 'reason' => 'Grund',
        ]]);
        $second = $orders->saveForYear($secondUser['id'], 2026, 'released', 1, 0, [[
            'category' => 'gift', 'description' => 'Zweiter Wunsch', 'reason' => 'Grund',
        ]]);

        $save = static function (OrderRepository $repository, array $order): array {
            return $repository->saveAdministration([
                'id' => $order['id'],
                'status' => 'definitive',
                'currentText' => $order['currentText'],
                'adminNotes' => null,
                'adultsCount' => 1,
                'childrenCount' => 0,
            ], [[
                'id' => $order['items'][0]['id'],
                'currentDescription' => $order['items'][0]['currentDescription'],
                'currentReason' => $order['items'][0]['currentReason'],
                'publicationStatus' => 'approved',
                'adminNotes' => null,
            ]]);
        };

        $firstDefinitive = $save($orders, $first);
        $secondDefinitive = $save($orders, $second);
        $firstAgain = $save($orders, $firstDefinitive);

        self::assertSame(1, $firstDefinitive['orderNumber']);
        self::assertSame(2, $secondDefinitive['orderNumber']);
        self::assertSame(1, $firstAgain['orderNumber']);
        self::assertSame(1, $firstDefinitive['items'][0]['itemNumber']);
    }
}
