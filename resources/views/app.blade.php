<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">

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

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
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
