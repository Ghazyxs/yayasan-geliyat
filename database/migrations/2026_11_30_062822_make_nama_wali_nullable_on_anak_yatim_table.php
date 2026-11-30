<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('anak_yatim', function (Blueprint $table): void {
            $table->string('nama_wali')->nullable()->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('anak_yatim')->whereNull('nama_wali')->update(['nama_wali' => '']);

        Schema::table('anak_yatim', function (Blueprint $table): void {
            $table->string('nama_wali')->nullable(false)->change();
        });
    }
};
