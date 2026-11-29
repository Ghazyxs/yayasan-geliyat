import type { InertiaLinkProps } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import type { ComponentType, SVGProps } from 'react';

export type BreadcrumbItem = {
    title: string;
    href: NonNullable<InertiaLinkProps['href']>;
};

export type NavIcon = LucideIcon | ComponentType<SVGProps<SVGSVGElement>>;

export type NavItem = {
    title: string;
    href: NonNullable<InertiaLinkProps['href']>;
    icon?: NavIcon | null;
    isActive?: boolean;
};
