<?php

declare(strict_types=1);

namespace Tests\Registration;

use App\Configuration\Data\FrontendConfigRepository;
use App\Registration\Actions\GiftReceiptSearchAction;
use App\Registration\Data\GiftReceiptRepository;
use PDO;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Slim\Psr7\Factory\ServerRequestFactory;
use Slim\Psr7\Response;
use Tests\Support\TestDatabase;

final class GiftReceiptSearchActionTest extends TestCase
{
    private PDO $pdo;
    private GiftReceiptSearchAction $action;

    protected function setUp(): void
    {
        $this->pdo = TestDatabase::create();
        $this->pdo->exec("INSERT INTO frontend_config (id, variable_name, value, access_group, update_group, label)
            VALUES ('year', 'campaign_year', '\"2035\"', '[]', '[]', 'Year')");
        $this->pdo->exec("INSERT INTO orders (id, user_id, year, order_number, status, current_text)
            VALUES ('current', 'client', 2035, 12, 'definitive', 'Family needs winter clothing'),
                   ('previous', 'client', 2034, 12, 'definitive', 'Old winter clothing')");
        $insert = $this->pdo->prepare('INSERT INTO order_items
            (id, order_id, item_number, current_title, original_description, current_description, status, publication_status, fulfillment_status, received_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
        $insert->execute(['current-1', 'current', 1, 'Warm coat', 'Original', 'A red winter coat', 'approved', 'approved', 'available', null]);
        $insert->execute(['current-2', 'current', 2, 'Hidden wish', 'Original', 'Private details', 'approved', 'rejected', 'available', null]);
        $insert->execute(['previous-1', 'previous', 1, 'Old coat', 'Original', 'Old winter coat', 'approved', 'approved', 'available', null]);
        $this->action = new GiftReceiptSearchAction(
            new GiftReceiptRepository($this->pdo),
            new FrontendConfigRepository($this->pdo),
        );
    }

    public function testSearchesCurrentCampaignTextsAndReturnsGiftNumbers(): void
    {
        $response = $this->search('red winter');

        self::assertSame(200, $response->getStatusCode());
        $body = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame(2035, $body['campaignYear']);
        self::assertFalse($body['hasMore']);
        self::assertSame(['12-1'], array_column($body['results'], 'giftNumber'));
        self::assertSame('Warm coat', $body['results'][0]['currentTitle']);
    }

    public function testSearchUsesTheCurrentCampaignYearAndApprovedItemsOnly(): void
    {
        $response = $this->search('coat');

        self::assertSame(200, $response->getStatusCode());
        $body = json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR);
        self::assertSame(['12-1'], array_column($body['results'], 'giftNumber'));
    }

    #[DataProvider('invalidSearches')]
    public function testRejectsEmptyAndTooShortSearches(string $query): void
    {
        $response = $this->search($query);

        self::assertSame(400, $response->getStatusCode());
        self::assertSame(
            'INVALID_GIFT_SEARCH',
            json_decode((string) $response->getBody(), true, 512, JSON_THROW_ON_ERROR)['error']['code'],
        );
    }

    public static function invalidSearches(): array
    {
        return [[''], ['a'], ['ab'], ['  ab  ']];
    }

    private function search(string $query): \Psr\Http\Message\ResponseInterface
    {
        return ($this->action)(
            (new ServerRequestFactory())->createServerRequest('GET', '/?q=' . urlencode($query)),
            new Response(),
        );
    }
}
