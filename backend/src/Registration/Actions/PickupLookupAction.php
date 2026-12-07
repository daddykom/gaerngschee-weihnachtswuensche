<?php

declare(strict_types=1);

namespace App\Registration\Actions;

use App\Configuration\Data\FrontendConfigRepository;
use App\Fairgate\Services\FairgateContactProvider;
use App\Fairgate\Services\FairgateContactProviderFactory;
use App\Registration\Data\PickupLookupRepository;
use App\Shared\Database\Database;
use App\Shared\Http\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Throwable;

final class PickupLookupAction
{
    public function __construct(
        private readonly ?PickupLookupRepository   $pickups = null,
        private readonly ?FrontendConfigRepository $config = null,
        private readonly ?FairgateContactProvider  $fairgate = null,
    )
    {
    }
    
    public function __invoke(ServerRequestInterface $request, ResponseInterface $response, array $args = []): ResponseInterface
    {
        $repository = $this->pickups ?? new PickupLookupRepository(Database::getConnection());
        $lookup = null;
        $number = $args['orderNumber'] ?? null;
        if (is_string($number) && preg_match('/^[1-9][0-9]{0,9}$/D', $number) === 1 && (int)$number <= 2147483647) {
            $year = ($this->config ?? new FrontendConfigRepository(Database::getConnection()))->findCampaignYear();
            $lookup = $repository->findByOrderNumber($year, (int)$number);
        } else if (isset($args['token']) && is_string($args['token']) && preg_match('/^[a-f0-9]{64}$/D', $args['token']) === 1) {
            $lookup = $repository->findByToken($args['token']);
            $year = is_array($lookup) ? (int)$lookup['order']['year'] : null;
        } else {
            return JsonResponse::error($response, 'INVALID_PICKUP_LOOKUP', 400);
        }

        if ($lookup === null) {
            return JsonResponse::error($response, 'PICKUP_NOT_FOUND', 404);
        }

        $fairgateAvailable = true;
        $firstName = null;
        $lastName = null;
        try {
            $data = ($this->fairgate ?? FairgateContactProviderFactory::create())
                ->findContactDataByEmail($lookup['clientEmail'], 'Klient*innen');
            $fairgateAvailable = ($data['success'] ?? false) === true;
            $contact = $data['data'] ?? null;
            if (is_array($contact)) {
                $firstName = self::nullableString($contact['first_name'] ?? null);
                $lastName = self::nullableString($contact['last_name'] ?? null);
            }
        } catch (Throwable) {
            $fairgateAvailable = false;
        }

        unset($lookup['clientEmail']);

        return JsonResponse::success($response, [
            'campaignYear' => $year,
            'fairgateAvailable' => $fairgateAvailable,
            'client' => [
                'firstName' => $firstName,
                'lastName' => $lastName,
            ],
            ...$lookup,
        ]);
    }

    private static function nullableString(mixed $value): ?string
    {
        $value = is_scalar($value) ? trim((string)$value) : '';

        return $value === '' ? null : $value;
    }
}
