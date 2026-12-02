import { Link, usePage } from '@inertiajs/react';
import { ChevronDown } from 'lucide-react';
import { WebsiteNavIcon } from '@/components/admin-nav-icons';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { UserMenuContent } from '@/components/user-menu-content';
import { useInitials } from '@/hooks/use-initials';
import type { BreadcrumbItem as BreadcrumbItemType, User } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    const { auth } = usePage().props as unknown as {
        auth?: { user?: User | null };
    };
    const user = auth?.user;
    const getInitials = useInitials();
    const shortName = user?.name?.trim().split(/\s+/)[0] || user?.name || '';

    return (
        <header className="sticky top-0 z-30 flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-[#e4eaec] bg-white/95 px-3 py-2 backdrop-blur-sm transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:min-h-12 sm:min-h-16 sm:px-4 md:rounded-t-xl">
            <div className="flex min-w-0 flex-1 items-center gap-2">
                <SidebarTrigger className="-ml-1 shrink-0 text-slate-600 hover:bg-slate-100 hover:text-slate-800" />
                <div className="hidden min-w-0 flex-1 sm:block">
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
                <Link
                    href="/"
                    title="Kunjungi Website Publik"
                    aria-label="Kunjungi Website Publik"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-[#e4eaec] bg-white text-[#087f8c] shadow-2xs transition-colors hover:border-[#cbebf0] hover:bg-[#e8f8fa] focus-visible:ring-2 focus-visible:ring-[#14bace] focus-visible:outline-none sm:size-10"
                >
                    <WebsiteNavIcon className="size-4 sm:size-[18px]" />
                </Link>

                {user && (
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#e4eaec] bg-white px-2 py-1 text-left shadow-2xs transition-colors hover:border-[#cbebf0] hover:bg-[#f7fcfd] focus-visible:ring-2 focus-visible:ring-[#14bace] focus-visible:outline-none sm:gap-2.5 sm:px-3 sm:py-1.5"
                                data-test="header-user-menu-button"
                            >
                                <Avatar className="size-6 shrink-0 overflow-hidden rounded-full sm:size-8">
                                    <AvatarImage
                                        src={user.avatar}
                                        alt={user.name}
                                    />
                                    <AvatarFallback className="rounded-full bg-[#e8f8fa] text-[10px] font-bold text-[#087f8c] sm:text-xs">
                                        {getInitials(user.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="grid min-w-0 leading-tight">
                                    <span className="max-w-[72px] truncate text-xs font-semibold text-[#1b2929] sm:hidden">
                                        {shortName}
                                    </span>
                                    <span className="hidden max-w-[180px] truncate text-sm font-semibold text-[#1b2929] sm:block">
                                        {user.name}
                                    </span>
                                    <span className="hidden truncate text-[11px] font-medium text-[#087f8c] sm:block">
                                        {user.role === 'super_admin'
                                            ? 'Super Admin'
                                            : 'Admin Bidang'}
                                    </span>
                                </div>
                                <ChevronDown className="size-3 shrink-0 text-slate-400 sm:size-3.5" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            className="min-w-56 rounded-lg"
                            align="end"
                            side="bottom"
                            sideOffset={8}
                        >
                            <UserMenuContent user={user} />
                        </DropdownMenuContent>
                    </DropdownMenu>
                )}
            </div>
        </header>
    );
}
