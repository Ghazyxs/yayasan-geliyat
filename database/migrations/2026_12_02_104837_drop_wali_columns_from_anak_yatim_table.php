<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $columnsToDrop = array_values(array_filter(
            ['nama_wali', 'no_telepon_wali'],
            fn (string $column): bool => Schema::hasColumn('anak_yatim', $column)
        ));

        if ($columnsToDrop !== []) {
            Schema::table('anak_yatim', function (Blueprint $table) use ($columnsToDrop) {
                $table->dropColumn($columnsToDrop);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('anak_yatim', function (Blueprint $table) {
            if (! Schema::hasColumn('anak_yatim', 'nama_wali')) {
                $table->string('nama_wali')->nullable()->after('no_telepon');
            }

            if (! Schema::hasColumn('anak_yatim', 'no_telepon_wali')) {
                $table->string('no_telepon_wali', 30)->nullable()->after('nama_wali');
            }
        });
    }
};
