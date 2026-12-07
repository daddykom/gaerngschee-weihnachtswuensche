<?php

declare(strict_types=1);

use Phinx\Migration\AbstractMigration;

final class CreatePickupDeliveries extends AbstractMigration
{
    public function change(): void
    {
        $this->table('pickup_deliveries', ['id' => false, 'primary_key' => 'id'])
            ->addColumn('id', 'string', ['limit' => 36])
            ->addColumn('order_id', 'string', ['limit' => 36])
            ->addColumn('confirmed_at', 'timestamp', ['default' => 'CURRENT_TIMESTAMP'])
            ->addColumn('confirmed_by', 'string', ['limit' => 36])
            ->addColumn('undone_at', 'timestamp', ['null' => true, 'default' => null])
            ->addColumn('undone_by', 'string', ['limit' => 36, 'null' => true, 'default' => null])
            ->addIndex(['order_id', 'confirmed_at'])
            ->addForeignKey('order_id', 'orders', 'id', [
                'delete' => 'CASCADE',
                'update' => 'CASCADE',
            ])
            ->addForeignKey('confirmed_by', 'users', 'id', [
                'delete' => 'RESTRICT',
                'update' => 'CASCADE',
            ])
            ->addForeignKey('undone_by', 'users', 'id', [
                'delete' => 'RESTRICT',
                'update' => 'CASCADE',
            ])
            ->create();

        $this->table('pickup_delivery_items', ['id' => false, 'primary_key' => 'id'])
            ->addColumn('id', 'string', ['limit' => 36])
            ->addColumn('pickup_delivery_id', 'string', ['limit' => 36])
            ->addColumn('order_item_id', 'string', ['limit' => 36])
            ->addIndex(['pickup_delivery_id', 'order_item_id'], ['unique' => true])
            ->addIndex('order_item_id')
            ->addForeignKey('pickup_delivery_id', 'pickup_deliveries', 'id', [
                'delete' => 'CASCADE',
                'update' => 'CASCADE',
            ])
            ->addForeignKey('order_item_id', 'order_items', 'id', [
                'delete' => 'RESTRICT',
                'update' => 'CASCADE',
            ])
            ->create();
    }
}
