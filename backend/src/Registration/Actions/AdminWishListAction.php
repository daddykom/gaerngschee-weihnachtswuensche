<?php

declare(strict_types=1);

namespace App\Registration\Actions;

use App\Registration\Data\AdminWishListRepository;
use App\Shared\Database\Database;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Shuchkin\SimpleXLSXGen;

final class AdminWishListAction
{
    public function __construct(private readonly ?AdminWishListRepository $lists = null)
    {
    }

    public function __invoke(ServerRequestInterface $request, ResponseInterface $response, array $args): ResponseInterface
    {
        $list = (string) ($args['list'] ?? '');
        $configuration = [
            'reserved' => [
                'title' => 'Nicht gelieferte, reservierte Wünsche',
                'filename' => 'nicht-gelieferte-reservierte-wuensche.xlsx',
            ],
            'open' => [
                'title' => 'Offene Wünsche',
                'filename' => 'offene-wuensche.xlsx',
            ],
        ];
        if (!isset($configuration[$list])) {
            return $response->withStatus(404);
        }

        $rows = [[
            'Verarbeitungsjahr',
            'Wunschnummer',
            'Titel',
            'Beschreibung',
            'Kategorie',
            'Erfüller',
            'Reserviert am',
            'Erhalten am',
        ]];
        foreach (($this->lists ?? new AdminWishListRepository(Database::getConnection()))->find($list) as $wish) {
            $rows[] = [
                $wish['processingYear'],
                $wish['wishNumber'],
                $wish['title'],
                $wish['description'],
                match ($wish['category']) {
                    'voucher' => 'Gutschein',
                    'gift' => 'Geschenk',
                    default => $wish['category'],
                },
                $wish['fulfiller'],
                $wish['reservedAt'],
                $wish['receivedAt'],
            ];
        }

        $content = (string) SimpleXLSXGen::fromArray($rows, $configuration[$list]['title']);

        $response->getBody()->write($content);
        return $response
            ->withHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            ->withHeader('Content-Disposition', 'attachment; filename="' . $configuration[$list]['filename'] . '"')
            ->withHeader('Content-Length', (string) strlen($content))
            ->withHeader('X-Content-Type-Options', 'nosniff');
    }
}
