<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <title>Akses invoice donasi | Yayasan Geliyat</title>
    <style>
        body { margin: 0; background: #f3f9fa; color: #334155; font: 1rem/1.6 system-ui, sans-serif; }
        main { max-width: 30rem; margin: 12vh auto; padding: 2rem; background: white; border: 1px solid #d9e9eb; border-radius: 1.25rem; }
        h1 { color: #1d2b2d; font-size: 1.6rem; line-height: 1.3; }
        strong, a { color: #08717e; }
        button { border: 0; border-radius: .7rem; background: #08717e; color: white; padding: .8rem 1.2rem; font: inherit; font-weight: 600; cursor: pointer; }
        @media (max-width: 36rem) { main { margin: 1rem; padding: 1.5rem; } }
    </style>
</head>
<body>
<main>
    <strong>Yayasan Geliyat</strong>
    @if ($resendUrl)
        <h1>Tautan invoice sudah kedaluwarsa</h1>
        <p>Status pembayaran Anda tidak berubah. Jika Anda mencantumkan email saat berdonasi, kami bisa mengirim tautan baru ke alamat tersebut.</p>
        <form method="post" action="{{ $resendUrl }}">
            @csrf
            <button type="submit">Kirim tautan baru ke email</button>
        </form>
    @else
        <h1>Permintaan diterima</h1>
        <p>Jika ada email yang terdaftar untuk donasi ini, periksa kotak masuk dan folder spam Anda.</p>
    @endif
    <p>Jika Anda tidak mencantumkan email atau belum menerima tautan, hubungi pengurus lewat WhatsApp di halaman donasi. Siapkan kode donasi Anda.</p>
    <a href="{{ route('donasi') }}">Ke halaman donasi</a>
</main>
</body>
</html>
