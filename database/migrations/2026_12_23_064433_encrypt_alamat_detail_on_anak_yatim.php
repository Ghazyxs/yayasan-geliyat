<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $this->convertAddresses(encrypt: true);
    }

    public function down(): void
    {
        $this->convertAddresses(encrypt: false);
    }

    private function convertAddresses(bool $encrypt): void
    {
        DB::transaction(function () use ($encrypt): void {
            $children = DB::table('anak_yatim')
                ->select('id', 'alamat_detail')
                ->whereNotNull('alamat_detail')
                ->lockForUpdate()
                ->lazyById(200);

            foreach ($children as $child) {
                $address = $child->alamat_detail;

                if ($encrypt && Crypt::appearsEncrypted($address)) {
                    // Pastikan kunci cocok sebelum melewati alamat yang sudah terenkripsi.
                    Crypt::decryptString($address);

                    continue;
                }

                DB::table('anak_yatim')->where('id', $child->id)->update([
                    'alamat_detail' => $encrypt ? Crypt::encryptString($address) : Crypt::decryptString($address),
                ]);
            }
        });
    }
};
