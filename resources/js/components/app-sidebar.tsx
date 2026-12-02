import { Link, usePage } from '@inertiajs/react';
import {
    AnakYatimNavIcon,
    DashboardNavIcon,
    DonasiNavIcon,
    KegiatanNavIcon,
    KeuanganNavIcon,
    LaporanNavIcon,
    PenggunaNavIcon,
} from '@/components/admin-nav-icons';
import AppLogo from '@/components/app-logo';
import { NavMain } from '@/components/nav-main';
import {
    Sidebar,
    SidebarContent,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { dashboard } from '@/routes';
import type { NavItem } from '@/types';

export function AppSidebar() {
    const { auth } = usePage().props as unknown as {
        auth?: { user?: { name: string; email: string; role?: string } };
    };
    const { isMobile, setOpenMobile } = useSidebar();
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
                                onClick={() => {
                                    if (isMobile) {
                                        setOpenMobile(false);
                                    }
                                }}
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
        </Sidebar>
    );
}
