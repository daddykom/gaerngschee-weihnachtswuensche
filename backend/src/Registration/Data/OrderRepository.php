<?php

declare(strict_types=1);

namespace App\Registration\Data;

use App\Shared\Events\EventRepository;
use App\Shared\Mail\EmailQueueRepository;
use PDO;

final class OrderRepository
{
    public function __construct(
        private readonly PDO $pdo,
        private readonly ?EventRepository $events = null,
    ) {
    }

    /** @return array<string, mixed>|null */
    public function findForYear(string $userId, int $year): ?array
    {
        $statement = $this->pdo->prepare(
            'SELECT orders.id, orders.user_id, users.email AS requester_email, orders.year, orders.order_number, orders.status, orders.adults_count, orders.children_count, orders.original_text, orders.current_text,
                    orders.admin_notes, orders.fairgate_adults_count, orders.fairgate_children_count, orders.processing_year,
                    orders.released_at, orders.definitive_at, orders.fairgate_status, orders.confirmation_email_sent_at, orders.fairgate_reminder_email_sent_at,
                    orders.created_at, orders.updated_at
             FROM orders INNER JOIN users ON users.id = orders.user_id
             WHERE orders.user_id = :user_id AND orders.year = :year',
        );
        $statement->execute(['user_id' => $userId, 'year' => $year]);
        $order = $statement->fetch();
        if (!is_array($order)) {
            return null;
        }

        return [
            'id' => $order['id'],
            'userId' => $order['user_id'],
            'requesterEmail' => (string) $order['requester_email'],
            'year' => (int) $order['year'],
            'orderNumber' => $order['order_number'] === null ? null : (int) $order['order_number'],
            'status' => $order['status'],
            'adultsCount' => (int) $order['adults_count'],
            'childrenCount' => (int) $order['children_count'],
            'originalText' => $order['original_text'],
             'currentText' => $order['current_text'],
            'adminNotes' => $order['admin_notes'],
            'fairgateAdultsCount' => $order['fairgate_adults_count'] === null ? null : (int) $order['fairgate_adults_count'],
            'fairgateChildrenCount' => $order['fairgate_children_count'] === null ? null : (int) $order['fairgate_children_count'],
            'processingYear' => $order['processing_year'] === null ? null : (int) $order['processing_year'],
            'releasedAt' => $order['released_at'],
            'definitiveAt' => $order['definitive_at'],
            'items' => $this->findItems((string) $order['id']),
            'fairgateStatus' => $order['fairgate_status'],
            'confirmationEmailSentAt' => $order['confirmation_email_sent_at'],
            'fairgateReminderEmailSentAt' => $order['fairgate_reminder_email_sent_at'],
            'createdAt' => $order['created_at'],
            'updatedAt' => $order['updated_at'],
        ];
    }

    /** @return list<array<string, mixed>> */
    public function findItems(string $orderId): array
    {
        $statement = $this->pdo->prepare(
            'SELECT id, order_id, item_number, category, person_type, person_index, original_title, current_title, original_description, current_description,
                    gift_link, original_reason, current_reason, personal_message, status, publication_status, fulfillment_status, admin_notes, fulfiller_email,
                    reserved_at, reservation_expires_at, due_at, received_at, created_at, updated_at
             FROM order_items WHERE order_id = :order_id ORDER BY created_at, id',
        );
        $statement->execute(['order_id' => $orderId]);

        return array_map(static fn (array $item): array => [
            'id' => (string) $item['id'],
            'orderId' => (string) $item['order_id'],
            'itemNumber' => $item['item_number'] === null ? null : (int) $item['item_number'],
            'category' => (string) $item['category'],
            'personType' => $item['person_type'] === null ? null : (string) $item['person_type'],
            'personIndex' => $item['person_index'] === null ? null : (int) $item['person_index'],
            'originalTitle' => (string) ($item['original_title'] ?? $item['original_description']),
            'currentTitle' => (string) ($item['current_title'] ?? $item['current_description']),
            'originalDescription' => (string) $item['original_description'],
            'currentDescription' => (string) $item['current_description'],
            'giftLink' => $item['gift_link'] ?? null,
            'originalReason' => $item['original_reason'],
            'currentReason' => $item['current_reason'],
            'personalMessage' => $item['personal_message'] ?? $item['current_reason'],
            'status' => (string) $item['status'],
            'publicationStatus' => (string) ($item['publication_status'] ?? $item['status']),
            'fulfillmentStatus' => $item['received_at'] !== null
                && in_array($item['fulfillment_status'], ['available', 'pending_confirmation', 'reserved'], true)
                ? 'received'
                : (string) ($item['fulfillment_status'] ?? 'available'),
            'adminNotes' => $item['admin_notes'] ?? null,
            'fulfillerEmail' => $item['fulfiller_email'],
            'reservedAt' => $item['reserved_at'],
            'reservationExpiresAt' => $item['reservation_expires_at'],
            'dueAt' => $item['due_at'],
            'receivedAt' => $item['received_at'],
            'createdAt' => $item['created_at'],
            'updatedAt' => $item['updated_at'],
        ], $statement->fetchAll());
    }

    /** @return list<array<string, mixed>> */
    public function findForFulfiller(string $email, ?string $search = null, ?string $category = null): array
    {
        $parameters = ['fulfiller_email' => strtolower(trim($email))];
        $conditions = [
            "orders.status = 'definitive'",
            "EXISTS (
                SELECT 1 FROM order_items available_items
                WHERE available_items.order_id = orders.id
                  AND available_items.publication_status = 'approved'
                  AND (
                    available_items.fulfillment_status = 'available'
                    OR (available_items.fulfillment_status = 'reserved' AND LOWER(available_items.fulfiller_email) = :fulfiller_email)
                  )
            )",
        ];

        if ($category !== null) {
            $conditions[] = "EXISTS (
                SELECT 1 FROM order_items category_items
                WHERE category_items.order_id = orders.id
                  AND category_items.category = :category
                  AND category_items.publication_status = 'approved'
                  AND (
                    category_items.fulfillment_status = 'available'
                    OR (category_items.fulfillment_status = 'reserved' AND LOWER(category_items.fulfiller_email) = :category_fulfiller_email)
                  )
            )";
            $parameters['category'] = $category;
            $parameters['category_fulfiller_email'] = strtolower(trim($email));
        }

        if ($search !== null && trim($search) !== '') {
            $conditions[] = "(
                LOWER(COALESCE(orders.current_text, '')) LIKE :search_order
                OR EXISTS (
                    SELECT 1 FROM order_items search_items
                    WHERE search_items.order_id = orders.id
                      AND search_items.publication_status = 'approved'
                      AND (
                        search_items.fulfillment_status = 'available'
                        OR (search_items.fulfillment_status = 'reserved' AND LOWER(search_items.fulfiller_email) = :search_fulfiller_email)
                      )
                      AND (
                        LOWER(COALESCE(search_items.current_description, '')) LIKE :search_description
                         OR LOWER(COALESCE(search_items.current_title, '')) LIKE :search_title
                      )
                )
            )";
            $term = '%' . strtolower(trim($search)) . '%';
            $parameters['search_order'] = $term;
            $parameters['search_fulfiller_email'] = strtolower(trim($email));
            $parameters['search_description'] = $term;
            $parameters['search_title'] = $term;
        }

        $statement = $this->pdo->prepare(
            'SELECT id, year, order_number, current_text
             FROM orders WHERE ' . implode(' AND ', $conditions) . ' ORDER BY year DESC, order_number ASC, id ASC',
        );
        $statement->execute($parameters);
        $orders = [];
        foreach ($statement->fetchAll() as $row) {
            $orderText = is_string($row['current_text']) ? $row['current_text'] : null;
            $items = $this->findFulfillerItems((string) $row['id'], $email, $category);
            $items = array_map(static fn (array $item): array => [
                ...$item,
                'wishNumber' => $item['itemNumber'] === null
                    ? null
                    : (string) $row['order_number'] . '-' . (string) $item['itemNumber'],
            ], $items);
            if ($search !== null && trim($search) !== '' && !self::contains($orderText, $search)) {
                $items = array_values(array_filter($items, static fn (array $item): bool =>
                    self::contains($item['currentDescription'] ?? null, $search)
                    || self::contains($item['title'] ?? null, $search)));
            }
            if ($items === []) {
                continue;
            }
            $orders[] = [
                'id' => (string) $row['id'],
                'year' => (int) $row['year'],
                'orderNumber' => (int) $row['order_number'],
                'currentText' => $orderText,
                'items' => $items,
            ];
        }

        return $orders;
    }

    /** @return list<array<string, mixed>> */
    private function findFulfillerItems(string $orderId, string $email, ?string $category): array
    {
        $conditions = [
            'order_id = :order_id',
            "publication_status = 'approved'",
            "(fulfillment_status = 'available' OR (fulfillment_status = 'reserved' AND LOWER(fulfiller_email) = :fulfiller_email))",
        ];
        $parameters = [
            'order_id' => $orderId,
            'fulfiller_email' => strtolower(trim($email)),
        ];
        if ($category !== null) {
            $conditions[] = 'category = :category';
            $parameters['category'] = $category;
        }
        $statement = $this->pdo->prepare(
            'SELECT id, item_number, category, person_type, person_index, current_title, current_description, gift_link, fulfillment_status, reserved_at
             FROM order_items WHERE ' . implode(' AND ', $conditions) . ' ORDER BY item_number ASC, id ASC',
        );
        $statement->execute($parameters);

        return array_map(static fn (array $item): array => [
            'id' => (string) $item['id'],
            'itemNumber' => (int) $item['item_number'],
            'wishNumber' => null,
            'category' => (string) $item['category'],
            'personType' => $item['person_type'] === null ? null : (string) $item['person_type'],
            'personIndex' => $item['person_index'] === null ? null : (int) $item['person_index'],
            'title' => (string) ($item['current_title'] ?? $item['current_description']),
            'currentDescription' => (string) $item['current_description'],
            'giftLink' => $item['gift_link'] ?? null,
            'fulfillmentStatus' => (string) $item['fulfillment_status'],
            'reservedAt' => $item['reserved_at'],
        ], $statement->fetchAll());
    }

    /** @return array<string, mixed>|null */
    public function reserveItemForFulfiller(string $itemId, string $email): ?array
    {
        $statement = $this->pdo->prepare(
            "UPDATE order_items
             SET fulfillment_status = 'reserved', fulfiller_email = :email, reserved_at = CURRENT_TIMESTAMP,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = :id AND publication_status = 'approved' AND fulfillment_status = 'available'
               AND EXISTS (SELECT 1 FROM orders WHERE orders.id = order_items.order_id AND orders.status = 'definitive')",
        );
        $statement->execute(['id' => $itemId, 'email' => strtolower(trim($email))]);
        if ($statement->rowCount() !== 1) {
            return null;
        }

        $result = $this->pdo->prepare(
            'SELECT order_id, id, item_number, fulfillment_status, reserved_at
             FROM order_items WHERE id = :id',
        );
        $result->execute(['id' => $itemId]);
        $item = $result->fetch();
        if (!is_array($item)) {
            return null;
        }

        return [
            'orderId' => (string) $item['order_id'],
            'id' => (string) $item['id'],
            'itemNumber' => (int) $item['item_number'],
            'fulfillmentStatus' => (string) $item['fulfillment_status'],
            'reservedAt' => $item['reserved_at'],
        ];
    }

    private static function contains(?string $value, string $search): bool
    {
        return $value !== null && str_contains(strtolower($value), strtolower($search));
    }

    /** @return list<array<string, mixed>> */
    public function findForAdministration(array $statuses, array $categories): array
    {
        $parameters = [];
        $conditions = [];
        if ($statuses !== []) {
            $placeholders = [];
            foreach (array_values($statuses) as $index => $status) {
                $key = 'status_' . $index;
                $placeholders[] = ':' . $key;
                $parameters[$key] = $status;
            }
            $conditions[] = 'orders.status IN (' . implode(', ', $placeholders) . ')';
        }
        if ($categories !== []) {
            $placeholders = [];
            foreach (array_values($categories) as $index => $category) {
                $key = 'category_' . $index;
                $placeholders[] = ':' . $key;
                $parameters[$key] = $category;
            }
            $conditions[] = 'EXISTS (SELECT 1 FROM order_items filter_items WHERE filter_items.order_id = orders.id AND filter_items.category IN (' . implode(', ', $placeholders) . '))';
        }
        $where = $conditions === [] ? '' : 'WHERE ' . implode(' AND ', $conditions);
        $statement = $this->pdo->prepare(
            'SELECT orders.id, orders.user_id, users.email, orders.year, orders.order_number, orders.status,
                    orders.adults_count, orders.children_count, orders.original_text, orders.current_text,
                    orders.admin_notes, orders.fairgate_status, orders.fairgate_adults_count, orders.fairgate_children_count,
                    orders.processing_year, orders.released_at, orders.definitive_at,
                    orders.confirmation_email_sent_at, orders.fairgate_reminder_email_sent_at,
                    orders.created_at, orders.updated_at
             FROM orders INNER JOIN users ON users.id = orders.user_id
             ' . $where . ' ORDER BY orders.created_at, orders.id',
        );
        $statement->execute($parameters);
        $orders = [];
        foreach ($statement->fetchAll() as $row) {
            $orders[] = [
                'id' => (string) $row['id'],
                'userId' => (string) $row['user_id'],
                'requesterEmail' => (string) $row['email'],
                'year' => (int) $row['year'],
                'orderNumber' => $row['order_number'] === null ? null : (int) $row['order_number'],
                'status' => (string) $row['status'],
                'adultsCount' => (int) $row['adults_count'],
                'childrenCount' => (int) $row['children_count'],
                'originalText' => $row['original_text'],
                'currentText' => $row['current_text'],
                'adminNotes' => $row['admin_notes'],
                'fairgateStatus' => $row['fairgate_status'],
                'fairgateAdultsCount' => $row['fairgate_adults_count'] === null ? null : (int) $row['fairgate_adults_count'],
                'fairgateChildrenCount' => $row['fairgate_children_count'] === null ? null : (int) $row['fairgate_children_count'],
                'processingYear' => $row['processing_year'] === null ? null : (int) $row['processing_year'],
                'releasedAt' => $row['released_at'],
                'definitiveAt' => $row['definitive_at'],
                'confirmationEmailSentAt' => $row['confirmation_email_sent_at'],
                'fairgateReminderEmailSentAt' => $row['fairgate_reminder_email_sent_at'],
                'items' => $this->findItems((string) $row['id']),
                'createdAt' => $row['created_at'],
                'updatedAt' => $row['updated_at'],
            ];
        }
        return $orders;
    }

    /** @param array<string, mixed> $order @param list<array<string, mixed>> $items */
    public function saveAdministration(array $order, array $items, ?callable $renderFulfillerRelease = null): array
    {
        $this->pdo->beginTransaction();
        try {
            $lock = $this->pdo->prepare('SELECT status, acceptance_email_sent_at FROM orders WHERE id = ?' . $this->lockSuffix());
            $lock->execute([$order['id']]);
            $previous = $lock->fetch();
            if (!is_array($previous)) {
                throw new \RuntimeException('Order was not found.');
            }
            $statement = $this->pdo->prepare(
                'UPDATE orders SET current_text = :current_text, admin_notes = :admin_notes,
                 adults_count = :adults_count, children_count = :children_count,
                  status = :status, definitive_at = CASE WHEN :is_definitive = 1 THEN COALESCE(definitive_at, CURRENT_TIMESTAMP) ELSE definitive_at END,
                 updated_at = CURRENT_TIMESTAMP WHERE id = :id',
            );
            $statement->execute([
                'id' => $order['id'],
                'current_text' => $order['currentText'] ?? null,
                'admin_notes' => $order['adminNotes'] ?? null,
                'adults_count' => $order['adultsCount'] ?? 0,
                'children_count' => $order['childrenCount'] ?? 0,
                'status' => $order['status'],
                'is_definitive' => $order['status'] === 'definitive' ? 1 : 0,
            ]);
            foreach ($items as $item) {
                $itemStatement = $this->pdo->prepare(
                    'UPDATE order_items SET category = :category, person_type = :person_type, person_index = :person_index,
                      current_title = :title, current_description = :description, gift_link = :gift_link,
                       personal_message = :personal_message, current_reason = :current_reason,
                     publication_status = :publication_status, status = :status, admin_notes = :admin_notes,
                     updated_at = CURRENT_TIMESTAMP WHERE id = :id AND order_id = :order_id',
                );
                $itemStatement->execute([
                    'id' => $item['id'],
                    'order_id' => $order['id'],
                    'description' => $item['currentDescription'],
                    'title' => $item['currentTitle'] ?? $item['currentDescription'],
                    'category' => $item['category'] ?? 'gift',
                    'person_type' => $item['personType'] ?? null,
                    'person_index' => $item['personIndex'] ?? null,
                    'gift_link' => $item['giftLink'] ?? null,
                    'personal_message' => $item['personalMessage'] ?? ($item['currentReason'] ?? null),
                    'current_reason' => $item['personalMessage'] ?? ($item['currentReason'] ?? null),
                    'publication_status' => $item['publicationStatus'],
                    'status' => $item['publicationStatus'],
                    'admin_notes' => $item['adminNotes'] ?? null,
                ]);
                if (isset($item['fulfillerRemoval'])) {
                    if ($renderFulfillerRelease === null) {
                        throw new \LogicException('Fulfiller-removal notification renderer is required.');
                    }
                    (new FulfillerReleaseRepository($this->pdo))->release(
                        (string) $order['id'],
                        (string) $item['id'],
                        $item['fulfillerRemoval'],
                        $renderFulfillerRelease,
                    );
                }
            }
            if ($order['status'] === 'definitive') {
                $this->assignDefinitiveNumbers((string) $order['id']);
                if ($previous['status'] !== 'definitive' && $previous['acceptance_email_sent_at'] === null) {
                    $recipient = $this->pdo->prepare('SELECT users.email FROM users INNER JOIN orders ON users.id = orders.user_id WHERE orders.id = ?');
                    $recipient->execute([$order['id']]);
                    // Persist the intent with the status change; missing configuration can be filled before a batch retry.
                    (new EmailQueueRepository($this->pdo))->enqueue('order', $order['id'], 'order_acceptance', (string) $recipient->fetchColumn(), ['subject' => '', 'html' => '', 'text' => ''], '');
                }
            }
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            $this->pdo->rollBack();
            throw $exception;
        }
        $result = $this->findById((string) $order['id']);
        return $result ?? throw new \RuntimeException('Order was not saved.');
    }

    private function assignDefinitiveNumbers(string $orderId): void
    {
        $orderStatement = $this->pdo->prepare('SELECT year, order_number FROM orders WHERE id = :id');
        $orderStatement->execute(['id' => $orderId]);
        $order = $orderStatement->fetch();
        if (!is_array($order)) {
            throw new \RuntimeException('Order was not found.');
        }

        if ($order['order_number'] === null) {
            $next = $this->pdo->prepare('SELECT COALESCE(MAX(order_number), 0) + 1 FROM orders WHERE year = :year');
            $next->execute(['year' => $order['year']]);
            $update = $this->pdo->prepare('UPDATE orders SET order_number = :order_number WHERE id = :id');
            $update->execute(['order_number' => (int) $next->fetchColumn(), 'id' => $orderId]);
        }

        $items = $this->pdo->prepare('SELECT id, item_number FROM order_items WHERE order_id = :order_id ORDER BY created_at, id');
        $items->execute(['order_id' => $orderId]);
        $rows = $items->fetchAll();
        $hasUnnumbered = array_filter($rows, static fn (array $row): bool => $row['item_number'] === null) !== [];
        if ($hasUnnumbered) {
            $update = $this->pdo->prepare('UPDATE order_items SET item_number = :item_number WHERE id = :id AND order_id = :order_id');
            foreach ($rows as $index => $row) {
                $update->execute(['item_number' => $index + 1, 'id' => $row['id'], 'order_id' => $orderId]);
            }
        }
    }

    /** @param callable(array): array{subject: string, html: string, text: string} $render @param callable(array): void $send */
    public function deliverAcceptanceNotification(string $orderId, callable $render, callable $send): string
    {
        $this->pdo->beginTransaction();
        try {
            // Immediate delivery and batch retries share the same lock and sent marker.
            $lock = $this->pdo->prepare('SELECT status, acceptance_email_sent_at FROM orders WHERE id = ?' . $this->lockSuffix());
            $lock->execute([$orderId]);
            $order = $lock->fetch();
            $pending = $this->pdo->prepare("SELECT * FROM email_queue WHERE reference_type = 'order' AND reference_id = ? AND email_type = 'order_acceptance'");
            $pending->execute([$orderId]);
            $email = $pending->fetch();
            $queue = new EmailQueueRepository($this->pdo);
            if (!is_array($order) || $order['acceptance_email_sent_at'] !== null || $order['status'] !== 'definitive') {
                if (is_array($email)) {
                    $queue->remove($email['id']);
                }
                $this->pdo->commit();
                return is_array($order) && $order['acceptance_email_sent_at'] !== null ? 'sent' : 'not_required';
            }
            if (!is_array($email)) {
                $this->pdo->commit();
                return 'not_required';
            }
            try {
                if ($email['html_body'] === '') {
                    $message = $render($this->findById($orderId));
                    $update = $this->pdo->prepare('UPDATE email_queue SET subject = ?, html_body = ?, text_body = ? WHERE id = ?');
                    $update->execute([$message['subject'], $message['html'], $message['text'], $email['id']]);
                    $email = [...$email, 'subject' => $message['subject'], 'html_body' => $message['html'], 'text_body' => $message['text']];
                }
                $send($email);
            } catch (\Throwable $exception) {
                $queue->recordFailure($email['id'], $exception->getMessage());
                $this->pdo->commit();
                return 'pending';
            }
            $this->pdo->prepare('UPDATE orders SET acceptance_email_sent_at = CURRENT_TIMESTAMP WHERE id = ?')->execute([$orderId]);
            $queue->remove($email['id']);
            $this->pdo->commit();
            return 'sent';
        } catch (\Throwable $exception) {
            $this->pdo->rollBack();
            throw $exception;
        }
    }

    private function lockSuffix(): string
    {
        return $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
    }

    /** @return list<array{id: string, email: string, order_number: int}> */
    public function findAcceptanceBackfillCandidates(int $year): array
    {
        $statement = $this->pdo->prepare($this->acceptanceBackfillQuery() . ' ORDER BY orders.order_number, orders.id');
        $statement->execute(['year' => $year]);
        return $statement->fetchAll();
    }

    public function enqueueAcceptanceBackfill(string $orderId, int $year): bool
    {
        $this->pdo->beginTransaction();
        try {
            // Recheck eligibility only after acquiring the same lock as admin saves and delivery.
            $lock = $this->pdo->prepare('SELECT id FROM orders WHERE id = ?' . $this->lockSuffix());
            $lock->execute([$orderId]);
            if ($lock->fetchColumn() === false) {
                $this->pdo->commit();
                return false;
            }
            $candidate = $this->pdo->prepare($this->acceptanceBackfillQuery() . ' AND orders.id = :id');
            $candidate->execute(['year' => $year, 'id' => $orderId]);
            $order = $candidate->fetch();
            if (!is_array($order)) {
                $this->pdo->commit();
                return false;
            }
            (new EmailQueueRepository($this->pdo))->enqueue('order', $orderId, 'order_acceptance', $order['email'], ['subject' => '', 'html' => '', 'text' => ''], '');
            $this->pdo->commit();
            return true;
        } catch (\Throwable $exception) {
            $this->pdo->rollBack();
            throw $exception;
        }
    }

    private function acceptanceBackfillQuery(): string
    {
        return "SELECT orders.id, users.email, orders.order_number
                FROM orders INNER JOIN users ON users.id = orders.user_id
                WHERE orders.year = :year AND orders.status = 'definitive'
                  AND orders.order_number > 0 AND orders.acceptance_email_sent_at IS NULL
                  AND EXISTS (SELECT 1 FROM order_items WHERE order_id = orders.id)
                  AND NOT EXISTS (SELECT 1 FROM order_items WHERE order_id = orders.id AND publication_status <> 'approved')
                  AND NOT EXISTS (SELECT 1 FROM email_queue WHERE reference_type = 'order'
                      AND reference_id = orders.id AND email_type = 'order_acceptance')";
    }

    /** @return array<string, mixed>|null */
    public function findById(string $orderId): ?array
    {
        $statement = $this->pdo->prepare('SELECT user_id, year FROM orders WHERE id = :id');
        $statement->execute(['id' => $orderId]);
        $row = $statement->fetch();
        return is_array($row) ? $this->findForYear((string) $row['user_id'], (int) $row['year']) : null;
    }

    /** @return list<array{orderId: string, email: string, year: int, status: string, adultsCount: int, childrenCount: int, fairgateStatus: ?string, createdAt: ?string}> */
    public function findAllForFairgatePersonCountCheck(?int $year = null): array
    {
        $query = 'SELECT orders.id, users.email, orders.year, orders.status,
                         orders.adults_count, orders.children_count,
                         orders.fairgate_status, orders.created_at
                  FROM orders INNER JOIN users ON users.id = orders.user_id
                  WHERE orders.status IN (\'released\', \'in_review\', \'definitive\', \'ready_for_pickup\', \'completed\')';
        $parameters = [];
        if ($year !== null) {
            $query .= ' AND orders.year = :year';
            $parameters['year'] = $year;
        }
        $query .= ' ORDER BY orders.year, orders.id';
        $statement = $this->pdo->prepare($query);
        $statement->execute($parameters);

        return array_map(static fn (array $row): array => [
            'orderId' => (string) $row['id'],
            'email' => (string) $row['email'],
            'year' => (int) $row['year'],
            'status' => (string) $row['status'],
            'adultsCount' => (int) $row['adults_count'],
            'childrenCount' => (int) $row['children_count'],
            'fairgateStatus' => is_string($row['fairgate_status']) ? $row['fairgate_status'] : null,
            'createdAt' => is_string($row['created_at']) ? $row['created_at'] : null,
        ], $statement->fetchAll());
    }

    public function findStatusForEmailAndYear(string $email, int $year): ?string
    {
        $statement = $this->pdo->prepare(
            'SELECT orders.status FROM orders INNER JOIN users ON users.id = orders.user_id
             WHERE LOWER(users.email) = LOWER(:email) AND orders.year = :year',
        );
        $statement->execute(['email' => strtolower(trim($email)), 'year' => $year]);
        $status = $statement->fetchColumn();
        return $status === false ? null : (string) $status;
    }

    /** @return list<array{order: array<string, mixed>, email: string}> */
    public function findOrdersWithPendingStatusEmails(): array
    {
        $statement = $this->pdo->query(
            "SELECT orders.id, orders.user_id, orders.year, users.email FROM orders
             INNER JOIN users ON users.id = orders.user_id
             WHERE orders.status = 'released'
               AND orders.confirmation_email_sent_at IS NULL
             ORDER BY orders.created_at, orders.id",
        );
        $orders = [];
        foreach ($statement->fetchAll() as $row) {
            $order = $this->findForYear((string) $row['user_id'], (int) $row['year']);
            if ($order !== null) {
                $orders[] = ['order' => $order, 'email' => (string) $row['email']];
            }
        }

        return $orders;
    }

    public function recordFairgateCounts(string $orderId, int $adultsCount, int $childrenCount): void
    {
        $statement = $this->pdo->prepare(
            'UPDATE orders SET fairgate_adults_count = :adults_count,
             fairgate_children_count = :children_count, updated_at = CURRENT_TIMESTAMP
             WHERE id = :id',
        );
        $statement->execute([
            'id' => $orderId,
            'adults_count' => $adultsCount,
            'children_count' => $childrenCount,
        ]);
    }

    public function markFairgateReminderSent(string $orderId): void
    {
        $statement = $this->pdo->prepare(
            'UPDATE orders SET fairgate_reminder_email_sent_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP WHERE id = :id',
        );
        $statement->execute(['id' => $orderId]);
    }

    /** @param list<array<string, mixed>> $items Kept for compatibility with historical callers. */
    public function saveForYear(
        string $userId,
        int $year,
        string $status,
        int $adultsCount,
        int $childrenCount,
        array $items = [],
        ?string $fairgateStatus = null,
        ?string $text = null,
        ?int $fairgateAdultsCount = null,
        ?int $fairgateChildrenCount = null,
    ): array {
        $this->pdo->beginTransaction();
        try {
            $find = $this->pdo->prepare('SELECT id, status FROM orders WHERE user_id = :user_id AND year = :year');
            $find->execute(['user_id' => $userId, 'year' => $year]);
            $existing = $find->fetch();
            $orderId = is_array($existing) ? (string) $existing['id'] : $this->createUuid();
            if (is_array($existing)) {
                $update = $this->pdo->prepare(
                    'UPDATE orders SET status = :status, adults_count = :adults_count, children_count = :children_count,
                       current_text = :current_text, fairgate_status = :fairgate_status,
                       fairgate_adults_count = :fairgate_adults_count, fairgate_children_count = :fairgate_children_count,
                      released_at = CASE WHEN :released_status = \'released\' THEN COALESCE(released_at, CURRENT_TIMESTAMP) ELSE released_at END,
                      processing_year = COALESCE(processing_year, :processing_year), confirmation_email_sent_at = NULL,
                     updated_at = CURRENT_TIMESTAMP WHERE id = :id',
                );
                $update->execute(['id' => $orderId, 'status' => $status, 'released_status' => $status, 'processing_year' => $year, 'adults_count' => $adultsCount, 'children_count' => $childrenCount, 'current_text' => $text, 'fairgate_status' => $fairgateStatus, 'fairgate_adults_count' => $fairgateAdultsCount, 'fairgate_children_count' => $fairgateChildrenCount]);
                if ((string) $existing['status'] !== $status) {
                    $this->recordStatusChanges(1);
                }
            } else {
                $insert = $this->pdo->prepare(
                    'INSERT INTO orders (id, user_id, year, status, adults_count, children_count, original_text, current_text, fairgate_status, fairgate_adults_count, fairgate_children_count, processing_year, released_at)
                      VALUES (:id, :user_id, :year, :status, :adults_count, :children_count, :original_text, :current_text, :fairgate_status, :fairgate_adults_count, :fairgate_children_count, :processing_year, CASE WHEN :released_status = \'released\' THEN CURRENT_TIMESTAMP ELSE NULL END)',
                );
                $insert->execute(['id' => $orderId, 'user_id' => $userId, 'year' => $year, 'status' => $status, 'released_status' => $status, 'processing_year' => $year, 'adults_count' => $adultsCount, 'children_count' => $childrenCount, 'original_text' => $text, 'current_text' => $text, 'fairgate_status' => $fairgateStatus, 'fairgate_adults_count' => $fairgateAdultsCount, 'fairgate_children_count' => $fairgateChildrenCount]);
                $this->recordStatusChanges(1);
            }
            if ($items === [] || isset($items[0]['category'], $items[0]['description'])) {
                $this->saveItems($orderId, $items, $status === 'draft' ? 'draft' : 'submitted');
            }
            $this->pdo->commit();
        } catch (\Throwable $exception) {
            $this->pdo->rollBack();
            throw $exception;
        }
        return $this->findForYear($userId, $year) ?? throw new \RuntimeException('Order was not saved.');
    }

    /** @param list<array{id?: string, category: string, personType: ?string, personIndex: ?int, title: string, description: string, giftLink: ?string, personalMessage: string}> $items */
    private function saveItems(string $orderId, array $items, string $itemStatus): void
    {
        $existing = $this->pdo->prepare('SELECT id FROM order_items WHERE order_id = :order_id');
        $existing->execute(['order_id' => $orderId]);
        $existingIds = array_map(static fn (array $row): string => (string) $row['id'], $existing->fetchAll());
        $submittedIds = [];

        foreach ($items as $item) {
            $itemId = isset($item['id']) && $item['id'] !== '' ? $item['id'] : $this->createUuid();
            $title = $item['title'] ?? $item['description'];
            $personalMessage = $item['personalMessage'] ?? ($item['reason'] ?? '');
            $submittedIds[] = $itemId;
            if (in_array($itemId, $existingIds, true)) {
                $statement = $this->pdo->prepare(
                    'UPDATE order_items SET category = :category, person_type = :person_type, person_index = :person_index, current_title = :title, current_description = :description,
                     gift_link = :gift_link, personal_message = :personal_message, current_reason = :current_reason,
                       status = :status, publication_status = :publication_status, updated_at = CURRENT_TIMESTAMP
                     WHERE id = :id AND order_id = :order_id',
                );
                $statement->execute([
                    'id' => $itemId,
                    'order_id' => $orderId,
                    'category' => $item['category'],
                    'person_type' => $item['personType'] ?? null,
                    'person_index' => $item['personIndex'] ?? null,
                    'title' => $title,
                    'description' => $item['description'],
                    'gift_link' => $item['giftLink'] ?? null,
                    'personal_message' => $personalMessage,
                    'current_reason' => $personalMessage,
                    'status' => $itemStatus,
                    'publication_status' => $itemStatus,
                ]);
                continue;
            }

            $statement = $this->pdo->prepare(
                'INSERT INTO order_items
                 (id, order_id, category, person_type, person_index, original_title, current_title, original_description, current_description,
                   gift_link, original_reason, current_reason, personal_message, status, publication_status)
                  VALUES (:id, :order_id, :category, :person_type, :person_index, :original_title, :current_title, :original_description,
                           :current_description, :gift_link, :original_reason, :current_reason, :personal_message, :status, :publication_status)',
            );
            $statement->execute([
                'id' => $itemId,
                'order_id' => $orderId,
                'category' => $item['category'],
                'person_type' => $item['personType'] ?? null,
                'person_index' => $item['personIndex'] ?? null,
                'original_title' => $title,
                'current_title' => $title,
                'original_description' => $item['description'],
                'current_description' => $item['description'],
                'gift_link' => $item['giftLink'] ?? null,
                'original_reason' => $personalMessage !== '' ? $personalMessage : null,
                'current_reason' => $personalMessage !== '' ? $personalMessage : null,
                'personal_message' => $personalMessage !== '' ? $personalMessage : null,
                'status' => $itemStatus,
                'publication_status' => $itemStatus,
            ]);
        }

        $delete = $this->pdo->prepare('DELETE FROM order_items WHERE order_id = :order_id AND id = :id');
        foreach (array_diff($existingIds, $submittedIds) as $itemId) {
            $delete->execute(['order_id' => $orderId, 'id' => $itemId]);
        }
    }

    public function markConfirmationEmailSent(string $orderId): void
    {
        $statement = $this->pdo->prepare('UPDATE orders SET confirmation_email_sent_at = CURRENT_TIMESTAMP WHERE id = :id');
        $statement->execute(['id' => $orderId]);
    }

    private function findYear(string $orderId): int
    {
        $statement = $this->pdo->prepare('SELECT year FROM orders WHERE id = :id');
        $statement->execute(['id' => $orderId]);
        return (int) $statement->fetchColumn();
    }

    private function recordStatusChanges(int $count): void
    {
        if ($count > 0) {
            ($this->events ?? new EventRepository($this->pdo))->increment('order-status-change', $count);
        }
    }

    private function createUuid(): string
    {
        $data = random_bytes(16);
        $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
        $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }
}
