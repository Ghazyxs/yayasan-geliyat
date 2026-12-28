@php
    $seo = $seo ?? \App\Support\Seo::defaults();
@endphp
<!DOCTYPE html>
<html lang="{{ $seo['html_lang'] ?? 'id' }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="theme-color" content="#14bace">

        <meta property="og:site_name" content="{{ $seo['site_name'] }}">
        <meta property="og:locale" content="{{ $seo['locale'] }}">
        <meta name="twitter:card" content="summary_large_image">
        <x-inertia::head>
            <title>{{ $seo['title'] }}</title>
            <meta name="description" content="{{ $seo['description'] }}" data-inertia="description">
            <meta name="robots" content="{{ $seo['robots'] }}" data-inertia="robots">
            @if ($seo['canonical'] !== '')
                <link rel="canonical" href="{{ $seo['canonical'] }}" data-inertia="canonical">
                <meta property="og:url" content="{{ $seo['canonical'] }}" data-inertia="og:url">
            @endif
            <meta property="og:type" content="{{ $seo['og_type'] }}" data-inertia="og:type">
            <meta property="og:title" content="{{ $seo['title'] }}" data-inertia="og:title">
            <meta property="og:description" content="{{ $seo['description'] }}" data-inertia="og:description">
            <meta property="og:image" content="{{ $seo['image'] }}" data-inertia="og:image">
            <meta name="twitter:title" content="{{ $seo['title'] }}" data-inertia="twitter:title">
            <meta name="twitter:description" content="{{ $seo['description'] }}" data-inertia="twitter:description">
            <meta name="twitter:image" content="{{ $seo['image'] }}" data-inertia="twitter:image">
            @foreach ($seo['json_ld'] as $index => $schema)
                <script type="application/ld+json" data-inertia="schema-{{ $index }}">{!! json_encode($schema, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) !!}</script>
            @endforeach
        </x-inertia::head>

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            html.dark {
                background-color: oklch(0.145 0 0);
            }

            @keyframes geliyat-spin {
                to {
                    transform: rotate(360deg);
                }
            }

            #initial-page-loader {
                position: fixed;
                inset: 0;
                z-index: 9999;
                display: flex;
                align-items: center;
                justify-content: center;
                background-color: #fbfdfd;
                transition: opacity 0.2s ease-out;
            }

            html.dark #initial-page-loader {
                background-color: #0d1416;
            }
        </style>

        <link rel="icon" href="/favicon.ico?v=2" sizes="any">
        <link rel="icon" href="/images/logo.png?v=2" type="image/png">
        <link rel="apple-touch-icon" href="/images/logo.png?v=2">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
    </head>
    <body class="font-sans antialiased">
        <div id="initial-page-loader" role="status" aria-label="Memuat halaman">
            <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
                <div style="position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center;">
                    <div style="position:absolute;inset:0;border-radius:9999px;border:3px solid rgba(20,186,206,0.2);"></div>
                    <div style="position:absolute;inset:0;border-radius:9999px;border:3px solid transparent;border-top-color:#14bace;border-right-color:#186972;animation:geliyat-spin 0.8s linear infinite;"></div>
                    <img src="/images/logo.png" alt="Yayasan Geliyat" style="width:40px;height:40px;border-radius:9999px;object-fit:contain;" />
                </div>
            </div>
        </div>
        <x-inertia::app />
    </body>
</html>
