<?php

declare(strict_types=1);

namespace Tests\Routes;

use App\Auth\Services\SessionService;
use App\Configuration\Data\FrontendConfigRepository;
use App\Fairgate\Services\FairgateContactProvider;
use App\Registration\Actions\PickupLookupAction;
use App\Registration\Data\PickupLookupRepository;
use App\Routes\UserRoutes;
use App\Users\Data\UserRepository;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;
use Tests\Support\TestDatabase;

final class PickupLookupRoutesTest extends TestCase
{
    protected function tearDown(): void
    {
        (new SessionService())->clear();
    }

    #[DataProvider('accessGroups')]
    public function testLookupIsAvailableOnlyToStaffAndAdmins(?string $group, int $status, string $code): void
    {
        (new SessionService())->clear();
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
            new PickupLookupAction(
                new PickupLookupRepository($pdo),
                new FrontendConfigRepository($pdo),
                new class () implements FairgateContactProvider {
                    public function hasContactByEmail(string $email, string $membership): bool
                    {
                        return false;
                    }

                    public function findContactDataByEmail(string $email, ?string $membership = null): array
                    {
                        return ['success' => true, 'data' => null];
                    }
                },
            ),
        );

        $response = $app->handle((new ServerRequestFactory())->createServerRequest('GET', '/user/pickups/12'));

        self::assertSame($status, $response->getStatusCode());
        self::assertSame($code, json_decode((string) $response->getBody(), true)['error']['code']);
    }

    public static function accessGroups(): array
    {
        return [
            ['admin', 404, 'PICKUP_NOT_FOUND'],
            ['user', 404, 'PICKUP_NOT_FOUND'],
            ['wunschbesteller', 404, 'NOT_FOUND'],
            ['wunscherfueller', 404, 'NOT_FOUND'],
            [null, 401, 'SESSION_EXPIRED'],
        ];
    }
}
