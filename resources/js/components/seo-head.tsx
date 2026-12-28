import { Head, usePage } from '@inertiajs/react';

export interface SeoData {
    title: string;
    description: string;
    canonical: string;
    robots: string;
    og_type: string;
    image: string;
    site_name: string;
    locale: string;
    html_lang: string;
    json_ld: Record<string, unknown>[];
}

export function SeoHead({ title }: { title?: string }) {
    const { seo } = usePage<{ seo?: SeoData }>().props;

    if (!seo) {
        return null;
    }

    return (
        <Head
            title={
                title ??
                (seo.robots.includes('noindex') ? undefined : seo.title)
            }
        >
            <meta
                head-key="description"
                name="description"
                content={seo.description}
            />
            <meta head-key="robots" name="robots" content={seo.robots} />
            {seo.canonical && (
                <link
                    head-key="canonical"
                    rel="canonical"
                    href={seo.canonical}
                />
            )}
            <meta head-key="og:type" property="og:type" content={seo.og_type} />
            <meta head-key="og:title" property="og:title" content={seo.title} />
            <meta
                head-key="og:description"
                property="og:description"
                content={seo.description}
            />
            {seo.canonical && (
                <meta
                    head-key="og:url"
                    property="og:url"
                    content={seo.canonical}
                />
            )}
            <meta head-key="og:image" property="og:image" content={seo.image} />
            <meta
                head-key="twitter:title"
                name="twitter:title"
                content={seo.title}
            />
            <meta
                head-key="twitter:description"
                name="twitter:description"
                content={seo.description}
            />
            <meta
                head-key="twitter:image"
                name="twitter:image"
                content={seo.image}
            />
            {seo.json_ld.map((schema, index) => (
                <script
                    key={`schema-${index}`}
                    head-key={`schema-${index}`}
                    type="application/ld+json"
                >
                    {JSON.stringify(schema).replaceAll('<', '\\u003c')}
                </script>
            ))}
        </Head>
    );
}
