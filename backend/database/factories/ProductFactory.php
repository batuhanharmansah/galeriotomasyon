<?php

namespace Database\Factories;

use App\Models\Product;

/**
 * @extends TenantOwnedFactory<Product>
 */
class ProductFactory extends TenantOwnedFactory
{
    protected $model = Product::class;

    public function definition(): array
    {
        return [
            'tenant_id' => TenantFactory::new(),
            'name' => 'Ürün '.fake()->unique()->numerify('####'),
            'sku' => fake()->unique()->bothify('SKU-####'),
            'unit' => 'adet',
            'purchase_price' => 100,
            'sale_price' => 150,
            'stock_quantity' => 10,
            'is_active' => true,
        ];
    }
}
