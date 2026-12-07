<?php

declare(strict_types=1);

namespace Tests\Shared\Mail;

use App\Shared\Mail\EmailTestAction;
use App\Shared\Mail\EmailSender;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Mailer\MailerInterface;
use PHPUnit\Framework\TestCase;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\Response;

final class EmailTestActionTest extends TestCase
{
    public function testListsMailTemplatesAndTheirParameters(): void
    {
        $response = (new EmailTestAction())(
            (new ServerRequestFactory())->createServerRequest('GET', '/admin/email-test'),
            new Response(),
        );

        $body = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);

        self::assertSame(200, $response->getStatusCode());
        self::assertSame('client-order', $body['templates'][0]['id']);
        self::assertSame('loginUrl', $body['templates'][0]['fields'][0]['key']);
        $released = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'fulfiller-released'))[0];
        self::assertSame(['wishNumber', 'wishTitle', 'wishDescription'], array_column($released['fields'], 'key'));
        self::assertSame([true, true, true], array_column($released['fields'], 'required'));
        $pickup = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'order-ready-for-pickup'));
        self::assertCount(1, $pickup);
        self::assertSame(['year', 'orderNumber', 'pickupDate', 'pickupLocation'], array_column($pickup[0]['fields'], 'key'));
        self::assertSame(['number', 'number', 'text', 'textarea'], array_column($pickup[0]['fields'], 'type'));
        self::assertSame([true, true, false, false], array_column($pickup[0]['fields'], 'required'));
        $acceptance = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'order-confirmation-definitive'))[0];
        self::assertSame($pickup[0]['fields'], $acceptance['fields']);
        $reservation = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'fulfiller-reservation'))[0];
        self::assertSame(['loginUrl', 'wishNumber', 'wishTitle', 'wishDescription', 'wishLink'], array_column($reservation['fields'], 'key'));
        self::assertSame(['key' => 'wishLink', 'type' => 'url', 'required' => false], $reservation['fields'][4]);
        $confirmation = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'fulfiller-reservation-confirmation'))[0];
        self::assertSame(['wishNumber', 'wishTitle', 'wishDescription', 'wishLink', 'handoverDate', 'handoverTime', 'handoverLocation'], array_column($confirmation['fields'], 'key'));
        self::assertSame(['key' => 'wishLink', 'type' => 'url', 'required' => false], $confirmation['fields'][3]);
        $reminder = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'fulfiller-reminder'))[0];
        self::assertSame(['wishNumber', 'wishTitle', 'wishDescription', 'handoverDate', 'handoverTime', 'handoverLocation'], array_column($reminder['fields'], 'key'));
        $review = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'order-confirmation-changes_requested'))[0];
        self::assertSame(['year', 'loginUrl', 'orderFeedback', 'wishNumber', 'wishTitle', 'wishFeedback'], array_column($review['fields'], 'key'));
        self::assertSame([true, true, false, false, false, false], array_column($review['fields'], 'required'));
        $delivery = array_values(array_filter($body['templates'], static fn (array $template): bool => $template['id'] === 'order-pickup-confirmation'))[0];
        self::assertSame(['year', 'orderNumber', 'wishNumber', 'wishTitle', 'wishDescription'], array_column($delivery['fields'], 'key'));
        self::assertSame(['number', 'number', 'text', 'text', 'textarea'], array_column($delivery['fields'], 'type'));
        self::assertSame([true, true, true, true, true], array_column($delivery['fields'], 'required'));
    }

    public function testRejectsInvalidEmailTestDataBeforeSending(): void
    {
        $request = (new ServerRequestFactory())
            ->createServerRequest('POST', '/admin/email-test')
            ->withHeader('Content-Type', 'application/json');
        $request->getBody()->write(json_encode([
            'recipient' => 'invalid',
            'template' => 'client-order',
            'parameters' => [],
        ], JSON_THROW_ON_ERROR));

        $response = (new EmailTestAction())($request, new Response());

        self::assertSame(422, $response->getStatusCode());
        self::assertSame(
            ['error' => ['code' => 'INVALID_EMAIL_TEST_DATA', 'details' => []]],
            json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR),
        );
    }

    #[DataProvider('invalidPickupParameters')]
    public function testRejectsInvalidPickupParametersWithoutSending(array $parameters): void
    {
        $mailer = $this->createMock(MailerInterface::class);
        $mailer->expects(self::never())->method('send');
        $sender = new EmailSender($mailer, 'noreply@example.com', 'Gärngschee');
        $request = (new ServerRequestFactory())->createServerRequest('POST', '/admin/email-test')->withHeader('Content-Type', 'application/json');
        $request->getBody()->write(json_encode(['recipient' => 'test@example.com', 'template' => 'order-ready-for-pickup', 'parameters' => $parameters], JSON_THROW_ON_ERROR));
        self::assertSame(422, (new EmailTestAction($sender))($request, new Response())->getStatusCode());
    }

    public static function invalidPickupParameters(): array
    {
        return [
            [[]],
            [['year' => '2026']],
            [['year' => '2026', 'orderNumber' => '0']],
            [['year' => '-1', 'orderNumber' => '12']],
            [['year' => '2026', 'orderNumber' => '12.3']],
            [['year' => '2026', 'orderNumber' => str_repeat('9', 30)]],
            [['year' => true, 'orderNumber' => '12']],
            [['year' => '2026', 'orderNumber' => '12', 'pickupDate' => []]],
            [['year' => '2026', 'orderNumber' => '12', 'pickupLocation' => []]],
        ];
    }

    public function testRejectsInvalidPickupDeliveryConfirmationParametersWithoutSending(): void
    {
        $mailer = $this->createMock(MailerInterface::class);
        $mailer->expects(self::never())->method('send');
        $sender = new EmailSender($mailer, 'noreply@example.com', 'Gärngschee');
        $request = (new ServerRequestFactory())
            ->createServerRequest('POST', '/admin/email-test')
            ->withHeader('Content-Type', 'application/json');
        $request->getBody()->write(json_encode([
            'recipient' => 'test@example.com',
            'template' => 'order-pickup-confirmation',
            'parameters' => ['year' => '2026', 'orderNumber' => '12'],
        ], JSON_THROW_ON_ERROR));

        self::assertSame(422, (new EmailTestAction($sender))($request, new Response())->getStatusCode());
    }

    public function testRejectsNonScalarOptionalReviewParametersWithoutSending(): void
    {
        $mailer = $this->createMock(MailerInterface::class);
        $mailer->expects(self::never())->method('send');
        $sender = new EmailSender($mailer, 'noreply@example.com', 'Gärngschee');
        foreach (['orderFeedback', 'wishNumber', 'wishTitle', 'wishFeedback'] as $key) {
            $request = (new ServerRequestFactory())->createServerRequest('POST', '/admin/email-test');
            $request->getBody()->write(json_encode([
                'recipient' => 'test@example.com', 'template' => 'order-confirmation-changes_requested',
                'parameters' => ['year' => '2026', 'loginUrl' => 'https://example.com/login', $key => ['invalid']],
            ], JSON_THROW_ON_ERROR));
            self::assertSame(422, (new EmailTestAction($sender))($request, new Response())->getStatusCode());
        }
    }
}
