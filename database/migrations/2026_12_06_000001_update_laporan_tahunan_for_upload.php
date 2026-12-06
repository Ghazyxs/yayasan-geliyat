<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('laporan_tahunan', function (Blueprint $table) {
            if (! Schema::hasColumn('laporan_tahunan', 'ringkasan')) {
                $table->text('ringkasan')->nullable()->after('judul');
            }
            if (! Schema::hasColumn('laporan_tahunan', 'file_path')) {
                $table->string('file_path')->nullable()->after('tanggal_penerbitan');
            }
            if (! Schema::hasColumn('laporan_tahunan', 'file_name')) {
                $table->string('file_name')->nullable()->after('file_path');
            }
            if (! Schema::hasColumn('laporan_tahunan', 'file_size')) {
                $table->unsignedBigInteger('file_size')->nullable()->after('file_name');
            }
        });

        $obsoleteColumns = array_values(array_filter([
            'nomor_dokumen',
            'latar_belakang',
            'tujuan_laporan',
            'kesimpulan',
            'harapan_evaluasi',
            'penandatangan_ketua',
            'penandatangan_sekretaris',
        ], fn (string $col) => Schema::hasColumn('laporan_tahunan', $col)));

        if ($obsoleteColumns !== []) {
            Schema::table('laporan_tahunan', function (Blueprint $table) use ($obsoleteColumns) {
                $table->dropColumn($obsoleteColumns);
            });
        }
    }

    public function down(): void
    {
        Schema::table('laporan_tahunan', function (Blueprint $table) {
            if (! Schema::hasColumn('laporan_tahunan', 'nomor_dokumen')) {
                $table->string('nomor_dokumen')->nullable()->after('judul');
            }
            if (! Schema::hasColumn('laporan_tahunan', 'latar_belakang')) {
                $table->text('latar_belakang')->nullable();
            }
            if (! Schema::hasColumn('laporan_tahunan', 'tujuan_laporan')) {
                $table->text('tujuan_laporan')->nullable();
            }
            if (! Schema::hasColumn('laporan_tahunan', 'kesimpulan')) {
                $table->text('kesimpulan')->nullable();
            }
            if (! Schema::hasColumn('laporan_tahunan', 'harapan_evaluasi')) {
                $table->text('harapan_evaluasi')->nullable();
            }
            if (! Schema::hasColumn('laporan_tahunan', 'penandatangan_ketua')) {
                $table->string('penandatangan_ketua')->default('Nina Mahdiah, S.Ag., M.Sos.');
            }
            if (! Schema::hasColumn('laporan_tahunan', 'penandatangan_sekretaris')) {
                $table->string('penandatangan_sekretaris')->default('Juaningsih');
            }
        });

        $addedColumns = array_values(array_filter([
            'ringkasan',
            'file_path',
            'file_name',
            'file_size',
        ], fn (string $col) => Schema::hasColumn('laporan_tahunan', $col)));

        if ($addedColumns !== []) {
            Schema::table('laporan_tahunan', function (Blueprint $table) use ($addedColumns) {
                $table->dropColumn($addedColumns);
            });
        }
    }
};
