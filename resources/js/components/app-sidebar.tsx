import { Link, usePage } from '@inertiajs/react';
import { LogOut } from 'lucide-react';
import {
    AnakYatimNavIcon,
    DashboardNavIcon,
    DonasiNavIcon,
    KegiatanNavIcon,
    KeuanganNavIcon,
    LaporanNavIcon,
    PenggunaNavIcon,
    WebsiteNavIcon,
} from '@/components/admin-nav-icons';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { auth } = usePage().props as unknown as {
        auth?: { user?: { name: string; email: string; role?: string } };
    };
    const isSuperAdmin = auth?.user?.role === 'super_admin';

    const mainNavItems: NavItem[] = [
        {
            title: 'Dashboard',
            href: dashboard(),
            icon: DashboardNavIcon,
        },
        {
            title: 'Pengelolaan Anak Yatim',
            href: '/admin/anak-yatim',
            icon: AnakYatimNavIcon,
        },
        {
            title: 'Pengelolaan Donasi',
            href: '/admin/donasi',
            icon: DonasiNavIcon,
        },
        {
            title: 'Pengelolaan Kegiatan',
            href: '/admin/kegiatan',
            icon: KegiatanNavIcon,
        },
        ...(isSuperAdmin
            ? [
                  {
                      title: 'Keuangan',
                      href: '/admin/keuangan',
                      icon: KeuanganNavIcon,
                  },
              ]
            : []),
        {
            title: 'Laporan',
            href: '/admin/laporan',
            icon: LaporanNavIcon,
        },
        ...(isSuperAdmin
            ? [
                  {
                      title: 'Manajemen Pengguna',
                      href: '/admin/pengguna',
                      icon: PenggunaNavIcon,
                  },
              ]
            : []),
    ];

    const publicSiteItem: NavItem[] = [
        {
            title: 'Kunjungi Website Publik',
            href: '/',
            icon: WebsiteNavIcon,
        },
    ];

    return (
        <Sidebar
            collapsible="icon"
            variant="inset"
            className="border-r border-[#e4eaec] bg-white"
        >
            <SidebarHeader className="border-b border-[#f0f4f5] bg-white pb-3">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton
                            size="lg"
                            asChild
                            className="hover:bg-transparent"
                        >
                            <Link
                                href={dashboard()}
                                prefetch
                                className="flex items-center gap-3"
                            >
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="gap-4 bg-white pt-3">
                <NavMain items={mainNavItems} label="RUANG KERJA" />
            </SidebarContent>

            <SidebarFooter className="border-t border-[#f0f4f5] bg-white pt-2">
                <NavMain items={publicSiteItem} label="TAUTAN SITUS" />
                <NavUser />
                <div className="px-2 pt-1 pb-1">
                    <Link
                        href="/logout"
                        method="post"
                        as="button"
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
                    >
                        <LogOut className="size-4 shrink-0" />
                        <span>Keluar Akun (Logout)</span>
                    </Link>
                </div>
            </SidebarFooter>
        </Sidebar>
    );
}
