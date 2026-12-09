<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('bidang')
            ->where('kode', 'ekonomi')
            ->update([
                'gambar' => '/images/bidang/ekonomi.jpg',
                'updated_at' => now(),
            ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('bidang')
            ->where('kode', 'ekonomi')
            ->where('gambar', '/images/bidang/ekonomi.jpg')
            ->update([
                'gambar' => 'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?q=80&w=1200&auto=format&fit=crop',
                'updated_at' => now(),
            ]);
    }
};
