<?php

declare(strict_types=1);

namespace App\Registration\Actions;

use App\Configuration\Data\FrontendConfigRepository;
use App\Registration\Data\PickupDeliveryRepository;
use App\Registration\Services\PickupDeliveryException;
use App\Shared\Database\Database;
use App\Shared\Http\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

final class PickupUndoAction
{
    public function __construct(
        private readonly ?PickupDeliveryRepository $deliveries = null,
        private readonly ?FrontendConfigRepository $config = null,
    ) {
    }

    public function __invoke(ServerRequestInterface $request, ResponseInterface $response, array $args = []): ResponseInterface
    {
        $userId = $request->getAttribute('user_id');
        if (!is_string($userId) || $userId === '') {
            return JsonResponse::error($response, 'SESSION_EXPIRED', 401);
        }

        $repository = $this->deliveries ?? new PickupDeliveryRepository(Database::getConnection());
        try {
            if (isset($args['orderNumber'])) {
                if (!is_string($args['orderNumber']) || preg_match('/^[1-9][0-9]{0,9}$/D', $args['orderNumber']) !== 1
                    || (int) $args['orderNumber'] > 2147483647) {
                    return JsonResponse::error($response, 'INVALID_PICKUP_LOOKUP', 400);
                }
                $result = $repository->undoByOrderNumber(
                    ($this->config ?? new FrontendConfigRepository(Database::getConnection()))->findCampaignYear(),
                    (int) $args['orderNumber'],
                    $userId,
                );
            } elseif (isset($args['token']) && is_string($args['token']) && preg_match('/^[a-f0-9]{64}$/D', $args['token']) === 1) {
                $result = $repository->undoByToken($args['token'], $userId);
            } else {
                return JsonResponse::error($response, 'INVALID_PICKUP_LOOKUP', 400);
            }

            return JsonResponse::success($response, $result);
        } catch (PickupDeliveryException $exception) {
            return JsonResponse::error($response, $exception->getMessage(), $exception->httpStatus);
        }
    }
}
