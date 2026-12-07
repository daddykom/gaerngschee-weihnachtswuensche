<?php

declare(strict_types=1);

namespace App\Registration\Actions;

use App\Configuration\Data\FrontendConfigRepository;
use App\Registration\Data\PickupDeliveryRepository;
use App\Registration\Services\PickupDeliveryException;
use App\Shared\Database\Database;
use App\Shared\Http\JsonResponse;
use App\Shared\Mail\EmailSenderInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

final class PickupDeliveryAction
{
    public function __construct(
        private readonly ?PickupDeliveryRepository $deliveries = null,
        private readonly ?FrontendConfigRepository $config = null,
        private readonly ?EmailSenderInterface $emails = null,
    ) {
    }

    public function __invoke(ServerRequestInterface $request, ResponseInterface $response, array $args = []): ResponseInterface
    {
        $userId = $request->getAttribute('user_id');
        if (!is_string($userId) || $userId === '') {
            return JsonResponse::error($response, 'SESSION_EXPIRED', 401);
        }

        $repository = $this->deliveries ?? new PickupDeliveryRepository(Database::getConnection());
        $emails = $this->emails ?? new \App\Shared\Mail\EmailSender();
        $render = fn (array $order, array $wishes): array => $emails->renderPickupDeliveryNotification($order, $wishes);
        $send = function (array $email) use ($emails): void {
            $emails->sendStoredEmail(
                (string) $email['recipient'],
                (string) $email['subject'],
                (string) $email['html_body'],
                (string) $email['text_body'],
            );
        };

        try {
            if (isset($args['orderNumber'])) {
                if (!is_string($args['orderNumber']) || preg_match('/^[1-9][0-9]{0,9}$/D', $args['orderNumber']) !== 1
                    || (int) $args['orderNumber'] > 2147483647) {
                    return JsonResponse::error($response, 'INVALID_PICKUP_LOOKUP', 400);
                }
                $result = $repository->deliverByOrderNumber(
                    ($this->config ?? new FrontendConfigRepository(Database::getConnection()))->findCampaignYear(),
                    (int) $args['orderNumber'],
                    $userId,
                    $render,
                    $send,
                );
            } elseif (isset($args['token']) && is_string($args['token']) && preg_match('/^[a-f0-9]{64}$/D', $args['token']) === 1) {
                $result = $repository->deliverByToken($args['token'], $userId, $render, $send);
            } else {
                return JsonResponse::error($response, 'INVALID_PICKUP_LOOKUP', 400);
            }

            return JsonResponse::success($response, $result);
        } catch (PickupDeliveryException $exception) {
            return JsonResponse::error($response, $exception->getMessage(), $exception->httpStatus);
        }
    }
}
