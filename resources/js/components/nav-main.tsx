import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { toUrl } from '@/lib/utils';
import type { NavItem } from '@/types';

export function NavMain({
    items,
    label = 'RUANG KERJA',
}: {
    items: NavItem[];
    label?: string;
}) {
    const { currentUrl } = useCurrentUrl();
    const { isMobile, setOpenMobile } = useSidebar();

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel className="text-[10px] font-semibold tracking-wider text-[#718083] uppercase">
                {label}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-1.5">
                {items.map((item) => {
                    const hrefPath = toUrl(item.href);
                    const active =
                        currentUrl === hrefPath ||
                        (hrefPath !== '/' &&
                            currentUrl.startsWith(`${hrefPath}/`)) ||
                        (hrefPath === '/admin/kegiatan' &&
                            currentUrl.startsWith('/admin/berita-umum'));

                    return (
                        <SidebarMenuItem key={item.title}>
                            <SidebarMenuButton
                                asChild
                                isActive={active}
                                tooltip={{ children: item.title }}
                                className="group/nav relative font-poppins text-xs font-medium text-slate-700 transition-all duration-200 hover:bg-[#e8f8fa]/80 hover:text-[#087f8c] data-[active=true]:bg-[#e8f8fa] data-[active=true]:font-semibold data-[active=true]:text-[#087f8c] [&>svg]:size-[18px]"
                            >
                                <Link
                                    href={item.href}
                                    prefetch
                                    onClick={() => {
                                        if (isMobile) {
                                            setOpenMobile(false);
                                        }
                                    }}
                                >
                                    {active && (
                                        <span
                                            aria-hidden="true"
                                            className="absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#14bace] group-data-[collapsible=icon]:hidden"
                                        />
                                    )}
                                    {item.icon && <item.icon />}
                                    <span>{item.title}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    );
                })}
            </SidebarMenu>
        </SidebarGroup>
    );
}
