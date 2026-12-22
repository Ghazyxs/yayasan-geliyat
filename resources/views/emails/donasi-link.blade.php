<div lang="id" style="max-width:540px;margin:0 auto;padding:24px;font:16px/1.6 Arial,sans-serif;color:#334155;">
    <h2 style="color:#08717e;">Yayasan Geliyat</h2>
    <p>Berikut tautan baru untuk melihat status dan invoice donasi Anda.</p>
    <p><a href="{{ $link->invoiceUrl() }}" style="display:inline-block;padding:12px 20px;border-radius:10px;background:#08717e;color:white;text-decoration:none;">Buka invoice donasi</a></p>
    <p>Tautan ini berlaku hingga <strong>{{ $link->deadlineLabel() }}</strong>. Batas waktu pembayaran tetap mengikuti Midtrans.</p>
    <p>Jangan bagikan tautan ini. Jika Anda tidak memintanya, abaikan email ini.</p>
</div>
