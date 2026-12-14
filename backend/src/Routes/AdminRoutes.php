<?php

declare(strict_types=1);

namespace App\Routes;

use App\Users\Data\UserRepository;
use App\Fairgate\Actions\FairgateTestAction;
use App\Fairgate\Actions\FairgateLookupAction;
use App\Registration\Data\OrderRepository;
use App\Registration\Actions\AdminOrderListAction;
use App\Registration\Actions\AdminOrderUpdateAction;
use App\Registration\Actions\AdminStatisticsAction;
use App\Registration\Actions\AdminWishListAction;
use App\Registration\Actions\AdminOrderItemImageUploadAction;
use App\Registration\Actions\AdminOrderItemImageGetAction;
use App\Registration\Actions\AdminOrderItemImageMetadataAction;
use App\Registration\Actions\AdminOrderItemImageDeleteAction;
use App\Registration\Data\OrderItemImageRepository;
use App\Configuration\Data\FrontendConfigRepository;
use App\Middleware\AuthMiddleware;
use App\Middleware\GroupMiddleware;
use App\Middleware\SuperuserMiddleware;
use App\Shared\Mail\EmailSenderInterface;
use App\Shared\Mail\EmailSender;
use App\Shared\Mail\EmailTestAction;
use App\Users\Actions\CreateUserAction;
use App\Users\Actions\DeleteUserAction;
use App\Users\Actions\GetUserAction;
use App\Users\Actions\ListUsersAction;
use App\Users\Actions\UpdateUserAction;
use App\Users\Actions\SendPasswordResetLinkAction;
use App\Middleware\RateLimitMiddleware;
use App\Shared\Http\RateLimitService;
use Slim\App;
use Slim\Routing\RouteCollectorProxy;

final class AdminRoutes
{
    public static function register(
        App $app,
        ?UserRepository $userRepository = null,
        ?EmailSenderInterface $emailSender = null,
        ?FairgateTestAction $fairgateTestAction = null,
        ?OrderRepository $orderRepository = null,
        ?FrontendConfigRepository $configRepository = null,
        ?RateLimitService $rateLimitService = null,
        ?FairgateLookupAction $fairgateLookupAction = null,
        ?AdminOrderListAction $adminOrderListAction = null,
        ?AdminOrderUpdateAction $adminOrderUpdateAction = null,
        ?EmailTestAction $emailTestAction = null,
        ?AdminStatisticsAction $adminStatisticsAction = null,
        ?AdminWishListAction $adminWishListAction = null,
        ?OrderItemImageRepository $orderItemImages = null,
    ): void {
        $app->group('/admin', function (RouteCollectorProxy $group) use ($userRepository, $emailSender, $fairgateTestAction, $orderRepository, $configRepository, $rateLimitService, $fairgateLookupAction, $adminOrderListAction, $adminOrderUpdateAction, $emailTestAction, $adminStatisticsAction, $adminWishListAction, $orderItemImages): void {

            $statistics = $group->get('/statistics', $adminStatisticsAction ?? new AdminStatisticsAction(config: $configRepository));
            $statistics->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $wishList = $group->get('/lists/{list}', $adminWishListAction ?? new AdminWishListAction());
            $wishList->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $orders = $group->get('/orders', $adminOrderListAction ?? new AdminOrderListAction($orderRepository));
            $orders->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $orderUpdate = $group->patch('/orders/{orderId}', $adminOrderUpdateAction ?? new AdminOrderUpdateAction($orderRepository, $emailSender));
            $orderUpdate->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $imagePath = '/orders/{orderId}/items/{itemId}/image';
            $imageUpload = $group->post($imagePath, new AdminOrderItemImageUploadAction($orderItemImages));
            $imageUpload->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());
            $imageGet = $group->get($imagePath, new AdminOrderItemImageGetAction($orderItemImages));
            $imageGet->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());
            $imageMetadata = $group->get($imagePath . '/metadata', new AdminOrderItemImageMetadataAction($orderItemImages));
            $imageMetadata->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());
            $imageDelete = $group->delete($imagePath, new AdminOrderItemImageDeleteAction($orderItemImages));
            $imageDelete->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $list = $group->get('/users', new ListUsersAction($userRepository));
            $list->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $detail = $group->get('/users/{userId}', new GetUserAction($userRepository));
            $detail->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $create = $group->post('/users', new CreateUserAction($userRepository, $emailSender));
            $create->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $update = $group->patch('/users/{userId}', new UpdateUserAction($userRepository, $emailSender));
            $update->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $passwordReset = $group->post('/users/{userId}/password-reset', new SendPasswordResetLinkAction($userRepository, null, $emailSender));
            if ($rateLimitService !== null) {
                $passwordReset->add(new RateLimitMiddleware(10, 60, static fn ($request): string => RateLimitMiddleware::session($request), $rateLimitService));
            }
            $passwordReset->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $delete = $group->delete('/users/{userId}', new DeleteUserAction($userRepository));
            $delete->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $fairgateTest = $group->get('/fairgate/test', $fairgateTestAction ?? new FairgateTestAction());
            $fairgateTest->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());

            $fairgateLookup = $group->get('/fairgate-lookup', $fairgateLookupAction ?? new FairgateLookupAction());
            $fairgateLookup->add(new SuperuserMiddleware($userRepository))->add(new AuthMiddleware());

            $emailTest = $group->map(['GET', 'POST'], '/email-test', $emailTestAction ?? new EmailTestAction($emailSender instanceof EmailSender ? $emailSender : null));
            $emailTest->add(new GroupMiddleware(['admin'], $userRepository))->add(new AuthMiddleware());
        });
    }
}
