<?php

declare(strict_types=1);

namespace App\Registration\Actions;

use App\Configuration\Data\FrontendConfigRepository;
use App\Registration\Data\GiftReceiptRepository;
use App\Shared\Database\Database;
use App\Shared\Http\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

final class GiftReceiptSearchAction
{
    public function __construct(
        private readonly ?GiftReceiptRepository $receipts = null,
        private readonly ?FrontendConfigRepository $config = null,
    ) {
    }

    public function __invoke(ServerRequestInterface $request, ResponseInterface $response): ResponseInterface
    {
        $query = $request->getQueryParams();
        $search = is_string($query['q'] ?? null) ? trim($query['q']) : '';
        if ($search === '' || strlen($search) < 3) {
            return JsonResponse::error($response, 'INVALID_GIFT_SEARCH', 400);
        }

        $config = $this->config ?? new FrontendConfigRepository(Database::getConnection());
        $receipts = $this->receipts ?? new GiftReceiptRepository(Database::getConnection());
        $year = $config->findCampaignYear();

        return JsonResponse::success($response, [
            'campaignYear' => $year,
            ...$receipts->search($year, $search),
        ]);
    }
}
