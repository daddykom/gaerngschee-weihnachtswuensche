<?php

declare(strict_types=1);

namespace Tests\Routes;

use App\Auth\Services\SessionService;
use App\Configuration\Data\FrontendConfigRepository;
use App\Registration\Actions\PickupUndoAction;
use App\Registration\Data\PickupDeliveryRepository;
use App\Routes\UserRoutes;
use App\Users\Data\UserRepository;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;
use Tests\Support\TestDatabase;

final class PickupUndoRoutesTest extends TestCase
{
    protected function tearDown(): void
    {
        (new SessionService())->clear();
    }

    #[DataProvider('accessGroups')]
    public function testUndoIsRestrictedToAdmins(?string $group, int $status, string $code): void
    {
        $pdo = TestDatabase::create();
        $pdo->exec(
            "INSERT INTO frontend_config (id, variable_name, value, access_group, update_group, label)
             VALUES ('year', 'campaign_year', '\"2035\"', '[]', '[]', 'Year')",
        );
        $users = new UserRepository($pdo);
        if ($group !== null) {
            $user = $users->createUser($group . '@example.com', 'secret', $group);
            (new SessionService())->setUser($user['id'], $group);
        }

        $app = AppFactory::create();
        $app->addRoutingMiddleware();
        UserRoutes::register(
            $app,
            $users,
            null,
            null,
            null,
            null,
            null,
            new PickupUndoAction(new PickupDeliveryRepository($pdo), new FrontendConfigRepository($pdo)),
        );

        $response = $app->handle(
            (new ServerRequestFactory())->createServerRequest('POST', '/user/pickups/12/undo'),
        );

        self::assertSame($status, $response->getStatusCode());
        self::assertSame($code, json_decode((string) $response->getBody(), true)['error']['code']);
    }

    public static function accessGroups(): array
    {
        return [
            ['admin', 404, 'PICKUP_NOT_FOUND'],
            ['user', 404, 'NOT_FOUND'],
            ['wunschbesteller', 404, 'NOT_FOUND'],
            ['wunscherfueller', 404, 'NOT_FOUND'],
            [null, 401, 'SESSION_EXPIRED'],
        ];
    }
}
