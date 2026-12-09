<?php

declare(strict_types=1);

namespace App\Routes;

use App\Middleware\AuthMiddleware;
use App\Middleware\GroupMiddleware;
use App\Registration\Actions\GiftReceiptLookupAction;
use App\Registration\Actions\GiftReceiptSearchAction;
use App\Registration\Actions\PickupLookupAction;
use App\Registration\Actions\PickupDeliveryAction;
use App\Registration\Actions\PickupUndoAction;
use App\Registration\Actions\ReceiveGiftAction;
use App\Users\Actions\GetUserAction;
use App\Users\Actions\UpdateUserAction;
use App\Users\Data\UserRepository;
use App\Shared\Mail\EmailSenderInterface;
use Slim\App;
use Slim\Routing\RouteCollectorProxy;

final class UserRoutes
{
    public static function register(
        App $app,
        ?UserRepository $userRepository = null,
        ?EmailSenderInterface $emailSender = null,
        ?GiftReceiptLookupAction $giftReceiptLookup = null,
        ?ReceiveGiftAction $receiveGift = null,
        ?PickupLookupAction $pickupLookup = null,
        ?PickupDeliveryAction $pickupDelivery = null,
        ?PickupUndoAction $pickupUndo = null,
        ?GiftReceiptSearchAction $giftReceiptSearch = null,
    ): void {
        $app->group('/user', function (RouteCollectorProxy $group) use ($userRepository, $emailSender, $giftReceiptLookup, $giftReceiptSearch, $receiveGift, $pickupLookup, $pickupDelivery, $pickupUndo): void {
            $giftSearch = $group->get('/gift-receipts/search', $giftReceiptSearch ?? new GiftReceiptSearchAction());
            $giftSearch->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());
            $gift = $group->get('/gift-receipts/{giftNumber}', $giftReceiptLookup ?? new GiftReceiptLookupAction());
            $gift->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());
            $received = $group->post('/gift-receipts/{giftNumber}', $receiveGift ?? new ReceiveGiftAction());
            $received->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());

            $pickup = $group->get('/pickups/{orderNumber}', $pickupLookup ?? new PickupLookupAction());
            $pickup->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());
            $pickupByToken = $group->get('/pickups/token/{token}', $pickupLookup ?? new PickupLookupAction());
            $pickupByToken->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());
            $deliver = $group->post('/pickups/{orderNumber}/deliver', $pickupDelivery ?? new PickupDeliveryAction(emails: $emailSender));
            $deliver->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());
            $deliverByToken = $group->post('/pickups/token/{token}/deliver', $pickupDelivery ?? new PickupDeliveryAction(emails: $emailSender));
            $deliverByToken->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());
            $undo = $group->post('/pickups/{orderNumber}/undo', $pickupUndo ?? new PickupUndoAction());
            $undo->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());
            $undoByToken = $group->post('/pickups/token/{token}/undo', $pickupUndo ?? new PickupUndoAction());
            $undoByToken->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $profile = $group->get('/profile', new GetUserAction($userRepository));
            $profile->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());

            $updateProfile = $group->patch('/profile', new UpdateUserAction($userRepository, $emailSender));
            $updateProfile->add(new GroupMiddleware(['user', 'admin'], $userRepository))->add(new AuthMiddleware());
        });
    }
}
