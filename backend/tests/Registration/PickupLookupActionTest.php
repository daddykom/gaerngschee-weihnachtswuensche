<?php

declare(strict_types=1);

namespace Tests\Registration;

use App\Configuration\Data\FrontendConfigRepository;
use App\Fairgate\Services\FairgateContactProvider;
use App\Registration\Actions\PickupLookupAction;
use App\Registration\Data\PickupLookupRepository;
use PDO;
use PHPUnit\Framework\TestCase;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\Response;
use Tests\Support\TestDatabase;

final class PickupLookupActionTest extends TestCase
{
    private PDO $pdo;
    private string $token = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    protected function setUp(): void
    {
        $this->pdo = TestDatabase::create();
        $this->pdo->exec(
            "INSERT INTO frontend_config (id, variable_name, value, access_group, update_group, label)
             VALUES ('year', 'campaign_year', '\"2035\"', '[]', '[]', 'Year')",
        );
        $this->pdo->exec(
            "INSERT INTO users (id, email, password, `group`) VALUES
             ('client', 'client@example.invalid', 'unused', 'wunschbesteller')",
        );
        $this->pdo->exec(
            "INSERT INTO orders (id, user_id, year, order_number, status, pickup_token_hash)
             VALUES ('order', 'client', 2035, 12, 'ready_for_pickup', '" . hash('sha256', $this->token) . "')",
        );
        $this->pdo->exec(
            "INSERT INTO order_items (id, order_id, item_number, current_title, original_description, current_description,
                status, publication_status, fulfillment_status, received_at)
             VALUES ('item-1', 'order', 1, 'Wunsch', 'Original', 'Aktuelle Beschreibung',
                'approved', 'approved', 'received', '2035-12-01 12:00:00')",
        );
    }

    public function testLooksUpByConfiguredCampaignYearAndReturnsFairgateName(): void
    {
        $action = $this->action(new class () implements FairgateContactProvider {
            public function hasContactByEmail(string $email, string $membership): bool
            {
                return true;
            }

            public function findContactDataByEmail(string $email, ?string $membership = null): array
            {
                return ['success' => true, 'data' => ['first_name' => 'Jane', 'last_name' => 'Doe']];
            }
        });

        $response = $this->invoke($action, ['orderNumber' => '12']);
        $result = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);

        self::assertSame(200, $response->getStatusCode());
        self::assertSame(2035, $result['campaignYear']);
        self::assertTrue($result['fairgateAvailable']);
        self::assertSame(['firstName' => 'Jane', 'lastName' => 'Doe'], $result['client']);
        self::assertSame('order', $result['order']['id']);
        self::assertSame('received', $result['order']['items'][0]['fulfillmentStatus']);
        self::assertStringNotContainsString('client@example.invalid', (string) $response->getBody());
    }

    public function testLooksUpByQrTokenWithoutUsingTheConfiguredYear(): void
    {
        $action = $this->action(new class () implements FairgateContactProvider {
            public function hasContactByEmail(string $email, string $membership): bool
            {
                return false;
            }

            public function findContactDataByEmail(string $email, ?string $membership = null): array
            {
                return ['success' => true, 'data' => null];
            }
        });

        $response = $this->invoke($action, ['token' => $this->token]);
        $result = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);

        self::assertSame(200, $response->getStatusCode());
        self::assertSame(2035, $result['campaignYear']);
        self::assertTrue($result['fairgateAvailable']);
        self::assertNull($result['client']['firstName']);
        self::assertSame('ready_for_pickup', $result['order']['status']);
    }

    public function testFairgateFailureDoesNotHideTheOrder(): void
    {
        $action = $this->action(new class () implements FairgateContactProvider {
            public function hasContactByEmail(string $email, string $membership): bool
            {
                throw new \RuntimeException('Fairgate unavailable');
            }

            public function findContactDataByEmail(string $email, ?string $membership = null): array
            {
                throw new \RuntimeException('Fairgate unavailable');
            }
        });

        $response = $this->invoke($action, ['orderNumber' => '12']);
        $result = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);

        self::assertSame(200, $response->getStatusCode());
        self::assertFalse($result['fairgateAvailable']);
        self::assertNull($result['client']['firstName']);
        self::assertSame('order', $result['order']['id']);
    }

    public function testRejectsInvalidAndUnknownLookups(): void
    {
        $action = $this->action(new class () implements FairgateContactProvider {
            public function hasContactByEmail(string $email, string $membership): bool
            {
                return false;
            }

            public function findContactDataByEmail(string $email, ?string $membership = null): array
            {
                return ['success' => true, 'data' => null];
            }
        });

        self::assertSame(400, $this->invoke($action, ['orderNumber' => '0'])->getStatusCode());
        self::assertSame(404, $this->invoke($action, ['orderNumber' => '99'])->getStatusCode());
        self::assertSame(404, $this->invoke($action, ['token' => str_repeat('a', 64)])->getStatusCode());
    }

    private function action(FairgateContactProvider $fairgate): PickupLookupAction
    {
        return new PickupLookupAction(
            new PickupLookupRepository($this->pdo),
            new FrontendConfigRepository($this->pdo),
            $fairgate,
        );
    }

    /** @param array<string, string> $arguments */
    private function invoke(PickupLookupAction $action, array $arguments): \Psr\Http\Message\ResponseInterface
    {
        return $action(
            (new ServerRequestFactory())->createServerRequest('GET', '/'),
            new Response(),
            $arguments,
        );
    }
}
