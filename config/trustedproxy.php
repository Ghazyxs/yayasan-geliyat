<?php

$trustedProxies = array_values(array_filter(
    array_map('trim', explode(',', (string) env('TRUSTED_PROXIES', '')))
));

return [
    'proxies' => match ($trustedProxies) {
        [] => null,
        ['*'] => '*',
        default => $trustedProxies,
    },
];
