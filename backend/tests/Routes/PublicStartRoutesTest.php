<?php

declare(strict_types=1);

namespace Tests\Routes;

use App\Configuration\Data\FrontendConfigRepository;
use App\Fairgate\Services\FakeFairgateClient;
use App\Registration\Data\FairgateRegistrationRequestRepository;
use App\Registration\Data\OrderRepository;
use App\Routes\PublicRoutes;
use App\Registration\Services\AnmeldungService;
use App\Registration\Services\CampaignAvailabilityService;
use App\Registration\Services\FulfillerAvailabilityService;
use App\Registration\Services\RegistrationTokenService;
use App\Shared\Mail\EmailSenderInterface;
use Tests\Support\TestDatabase;
use PDO;
use PHPUnit\Framework\TestCase;
use Slim\Factory\AppFactory;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\Stream;

final class PublicStartRoutesTest extends TestCase
{
    public function testPhpTestRouteReturnsPlainText(): void
    {
        $app = AppFactory::create();
        $app->addRoutingMiddleware();
        PublicRoutes::register($app);

        $response = $app->handle((new ServerRequestFactory())->createServerRequest('GET', '/public/php-test'));

        self::assertSame(200, $response->getStatusCode());
        self::assertSame('text/plain; charset=utf-8', $response->getHeaderLine('Content-Type'));
        self::assertSame('PHP backend is reachable.', (string) $response->getBody());
    }

    public function testPublicConfigurationReturnsClientValuesOnly(): void
    {
        $pdo = TestDatabase::create();
        $insert = $pdo->prepare(
            'INSERT INTO frontend_config
                (id, variable_name, value, description, access_group, update_group, label)
             VALUES (:id, :variable_name, :value, :description, :access_group, :update_group, :label)',
        );
        foreach ([
            ['id' => 'campaign-year', 'variable_name' => 'campaign_year', 'value' => '2026', 'access_group' => ['wunschbesteller']],
            ['id' => 'campaign-start', 'variable_name' => 'campaign_start_date', 'value' => '2026-01-01', 'access_group' => ['wunschbesteller']],
            ['id' => 'campaign-end', 'variable_name' => 'campaign_end_date', 'value' => '2026-12-31', 'access_group' => ['wunschbesteller']],
            ['id' => 'fulfiller-start', 'variable_name' => 'fulfiller_start_date', 'value' => '2026-01-01', 'access_group' => ['wunschbesteller']],
            ['id' => 'fulfiller-end', 'variable_name' => 'fulfiller_end_date', 'value' => '2026-12-31', 'access_group' => ['wunschbesteller']],
            ['id' => 'maximum-orders', 'variable_name' => 'maximum_orders_per_year', 'value' => '999999', 'access_group' => ['wunschbesteller']],
            ['id' => 'maximum-order-items', 'variable_name' => 'maximum_order_items_per_year', 'value' => '600', 'access_group' => ['wunschbesteller']],
            ['id' => 'client-url', 'variable_name' => 'fairgate_url', 'value' => 'https://fairgate.example', 'access_group' => ['wunschbesteller']],
            ['id' => 'client-message', 'variable_name' => 'client_message', 'value' => 'Message', 'access_group' => ['admin', 'wunschbesteller']],
            ['id' => 'admin-email', 'variable_name' => 'fairgate_test_email', 'value' => 'admin@example.com', 'access_group' => ['admin']],
        ] as $config) {
            $insert->execute([
                ...$config,
                'value' => json_encode($config['value'], JSON_THROW_ON_ERROR),
                'access_group' => json_encode($config['access_group'], JSON_THROW_ON_ERROR),
                'description' => '',
                'update_group' => '[]',
                'label' => '',
            ]);
        }

        $app = AppFactory::create();
        $app->addRoutingMiddleware();
        PublicRoutes::register(
            $app,
            null,
            null,
            new FrontendConfigRepository($pdo),
            null,
            null,
            null,
            new FulfillerAvailabilityService($pdo, new FrontendConfigRepository($pdo)),
            null,
            null,
            new CampaignAvailabilityService($pdo, new FrontendConfigRepository($pdo)),
        );

        $response = $app->handle((new ServerRequestFactory())->createServerRequest('GET', '/public/configuration'));

        self::assertSame(200, $response->getStatusCode());
        self::assertSame(
            '[{"variableName":"campaign_end_date","value":"2026-12-31"},{"variableName":"campaign_start_date","value":"2026-01-01"},{"variableName":"campaign_year","value":"2026"},{"variableName":"client_message","value":"Message"},{"variableName":"fairgate_url","value":"https:\/\/fairgate.example"},{"variableName":"fulfiller_end_date","value":"2026-12-31"},{"variableName":"fulfiller_start_date","value":"2026-01-01"},{"variableName":"maximum_order_items_per_year","value":"600"},{"variableName":"maximum_orders_per_year","value":"999999"},{"variableName":"fulfiller_availability_status","value":"open"},{"variableName":"campaign_availability_status","value":"open"}]',
            (string) $response->getBody(),
        );
    }

    public function testStartRequestReturnsValidationErrorForInvalidEmail(): void
    {
        $app = AppFactory::create();
        $app->addRoutingMiddleware();
        PublicRoutes::register($app, $this->service(), new RegistrationTokenService(TestDatabase::create()));

        $response = $app->handle($this->request('not-an-email'));

        self::assertSame(422, $response->getStatusCode());
        self::assertSame(
            '{"error":{"code":"INVALID_EMAIL","details":[]}}',
            (string) $response->getBody(),
        );
    }

    public function testStartRequestReturnsNeutralAcceptedResponse(): void
    {
        $pdo = TestDatabase::create();
        $app = AppFactory::create();
        $app->addRoutingMiddleware();
        PublicRoutes::register(
            $app,
            $this->service(),
            new RegistrationTokenService($pdo),
            $this->campaignConfig($pdo, '2026-08-01'),
            new OrderRepository($pdo),
            null,
            null,
            null,
            new FakeFairgateClient(),
            new FairgateRegistrationRequestRepository($pdo),
            new CampaignAvailabilityService($pdo, new FrontendConfigRepository($pdo)),
        );

        $response = $app->handle($this->request('person+fair1@example.com'));

        self::assertSame(202, $response->getStatusCode());
        self::assertSame(
            '{"sent":true}',
            (string) $response->getBody(),
        );
    }

    public function testStartRequestRejectsUnsupportedLanguage(): void
    {
        $app = AppFactory::create();
        $app->addRoutingMiddleware();
        PublicRoutes::register($app, $this->service(), new RegistrationTokenService(TestDatabase::create()));

        $response = $app->handle($this->request('person@example.com', 'fr'));

        self::assertSame(422, $response->getStatusCode());
        self::assertSame(
            '{"error":{"code":"UNSUPPORTED_LANGUAGE","details":[]}}',
            (string) $response->getBody(),
        );
    }

    public function testStartRequestReturnsServiceError(): void
    {
        $pdo = TestDatabase::create();
        $app = AppFactory::create();
        $app->addRoutingMiddleware();
        PublicRoutes::register(
            $app,
            $this->service(true),
            new RegistrationTokenService($pdo),
            $this->campaignConfig($pdo, '2026-08-01'),
            new OrderRepository($pdo),
            null,
            null,
            null,
            new FakeFairgateClient(),
            new FairgateRegistrationRequestRepository($pdo),
            new CampaignAvailabilityService($pdo, new FrontendConfigRepository($pdo)),
        );

        $response = $app->handle($this->request('person@example.com'));

        self::assertSame(503, $response->getStatusCode());
        self::assertSame(
            '{"error":{"code":"REQUEST_FAILED","details":[]}}',
            (string) $response->getBody(),
        );
    }

    private function service(bool $failToSend = false): AnmeldungService
    {
        return new AnmeldungService(
            $failToSend
                ? new class () implements EmailSenderInterface {
                    public function renderFulfillerReleased(array $wish): array
                    {
                        throw new \LogicException('Unexpected fulfiller-removal rendering.');
                    }

                    public function renderFulfillerReminder(array $wishes, array $handover, string $locale = 'de'): array
                    {
                        return [];
                    }
                    public function sendAnmeldung(string $recipient, \App\Registration\Services\AnmeldungMailVariant $variant, string $locale = 'de', ?string $loginUrl = null, ?array $wish = null, ?int $campaignYear = null): void
                    {
                        throw new \RuntimeException('SMTP failed');
                    }

                    public function renderFulfillerReservationConfirmation(array $wish, array $handover, string $locale = 'de'): array
                    {
                        return [];
                    }

                    public function sendOrderStatus(string $recipient, string $status, string $locale = 'de'): void
                    {
                        throw new \RuntimeException('SMTP failed');
                    }

                    public function sendUserCreated(string $recipient, string $temporaryPassword): void
                    {
                    }

                    public function sendUserEmailChanged(string $recipient): void
                    {
                    }

                    public function sendPasswordReset(string $recipient, string $resetUrl): void
                    {
                    }

                    public function sendOrderConfirmation(string $recipient, array $order): void
                    {
                    }

                    public function renderOrderConfirmation(array $order, string $mailStatus): array
                    {
                        return [];
                    }
                    public function renderPickupDeliveryNotification(array $order, array $wishes): array
                    {
                        return [];
                    }
                    public function renderDeliveryNotification(array $order, string $deliveryUrl, string $qrDataUri): array
                    {
                        return [];
                    }
                    public function sendStoredEmail(string $recipient, string $subject, string $html, string $text): void
                    {
                    }
                }
            : new class () implements EmailSenderInterface {
                public function renderFulfillerReleased(array $wish): array
                {
                    throw new \LogicException('Unexpected fulfiller-removal rendering.');
                }

                public function renderFulfillerReminder(array $wishes, array $handover, string $locale = 'de'): array
                {
                    return [];
                }
                public function sendAnmeldung(string $recipient, \App\Registration\Services\AnmeldungMailVariant $variant, string $locale = 'de', ?string $loginUrl = null, ?array $wish = null, ?int $campaignYear = null): void
                {
                }

                public function renderFulfillerReservationConfirmation(array $wish, array $handover, string $locale = 'de'): array
                {
                    return [];
                }

                public function sendOrderStatus(string $recipient, string $status, string $locale = 'de'): void
                {
                }

                public function sendUserCreated(string $recipient, string $temporaryPassword): void
                {
                }

                public function sendUserEmailChanged(string $recipient): void
                {
                }

                public function sendPasswordReset(string $recipient, string $resetUrl): void
                {
                }

                public function sendOrderConfirmation(string $recipient, array $order): void
                {
                }

                public function renderOrderConfirmation(array $order, string $mailStatus): array
                {
                    return [];
                }
                public function renderPickupDeliveryNotification(array $order, array $wishes): array
                {
                    return [];
                }
                public function renderDeliveryNotification(array $order, string $deliveryUrl, string $qrDataUri): array
                {
                    return [];
                }
                public function sendStoredEmail(string $recipient, string $subject, string $html, string $text): void
                {
                }
            },
        );
    }

    private function request(string $email, string $language = 'de'): \Psr\Http\Message\ServerRequestInterface
    {
        $stream = fopen('php://temp', 'r+');
        fwrite($stream, json_encode(['email' => $email, 'language' => $language], JSON_THROW_ON_ERROR));
        rewind($stream);

        return (new ServerRequestFactory())
            ->createServerRequest('POST', '/public/start')
            ->withHeader('Content-Type', 'application/json')
            ->withBody(new Stream($stream));
    }

    private function campaignConfig(PDO $pdo, string $startDate): FrontendConfigRepository
    {
        $pdo->prepare(
            'INSERT INTO frontend_config (id, variable_name, value, description, access_group, update_group, label)
             VALUES (:id, :variable_name, :value, :description, :access_group, :update_group, :label)',
        )->execute([
                'id' => 'campaign-start-date',
                'variable_name' => 'campaign_start_date',
                'value' => json_encode($startDate, JSON_THROW_ON_ERROR),
                'description' => '',
                'access_group' => json_encode(['admin', 'wunschbesteller'], JSON_THROW_ON_ERROR),
                'update_group' => json_encode(['admin'], JSON_THROW_ON_ERROR),
                'label' => '',
            ]);

        $pdo->prepare(
            'INSERT INTO frontend_config (id, variable_name, value, description, access_group, update_group, label)
             VALUES (:id, :variable_name, :value, :description, :access_group, :update_group, :label)',
        )->execute([
            'id' => 'campaign-end-date',
            'variable_name' => 'campaign_end_date',
            'value' => json_encode('2026-12-31', JSON_THROW_ON_ERROR),
            'description' => '',
            'access_group' => json_encode(['admin', 'wunschbesteller'], JSON_THROW_ON_ERROR),
            'update_group' => json_encode(['admin'], JSON_THROW_ON_ERROR),
            'label' => '',
        ]);

        $pdo->prepare(
            'INSERT INTO frontend_config (id, variable_name, value, description, access_group, update_group, label)
             VALUES (:id, :variable_name, :value, :description, :access_group, :update_group, :label)',
        )->execute([
            'id' => 'campaign-year',
            'variable_name' => 'campaign_year',
            'value' => json_encode('2026', JSON_THROW_ON_ERROR),
            'description' => '',
            'access_group' => json_encode(['admin', 'wunschbesteller'], JSON_THROW_ON_ERROR),
            'update_group' => json_encode(['admin'], JSON_THROW_ON_ERROR),
            'label' => '',
        ]);

        $pdo->prepare(
            'INSERT INTO frontend_config (id, variable_name, value, description, access_group, update_group, label)
             VALUES (:id, :variable_name, :value, :description, :access_group, :update_group, :label)',
        )->execute([
            'id' => 'fairgate-url',
            'variable_name' => 'fairgate_url',
            'value' => json_encode('https://www.fairgate.ch', JSON_THROW_ON_ERROR),
            'description' => '',
            'access_group' => json_encode(['admin', 'wunschbesteller'], JSON_THROW_ON_ERROR),
            'update_group' => json_encode(['admin'], JSON_THROW_ON_ERROR),
            'label' => '',
        ]);

        foreach ([
            ['maximum-orders', 'maximum_orders_per_year', '999999'],
            ['maximum-order-items', 'maximum_order_items_per_year', '600'],
        ] as [$id, $variableName, $value]) {
            $pdo->prepare(
                'INSERT INTO frontend_config (id, variable_name, value, description, access_group, update_group, label)
                 VALUES (:id, :variable_name, :value, :description, :access_group, :update_group, :label)',
            )->execute([
                'id' => $id,
                'variable_name' => $variableName,
                'value' => json_encode($value, JSON_THROW_ON_ERROR),
                'description' => '',
                'access_group' => json_encode(['admin', 'wunschbesteller'], JSON_THROW_ON_ERROR),
                'update_group' => json_encode(['admin'], JSON_THROW_ON_ERROR),
                'label' => '',
            ]);
        }

        return new FrontendConfigRepository($pdo);
    }
}
