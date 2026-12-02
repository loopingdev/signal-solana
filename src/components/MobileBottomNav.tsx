"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Clock, PieChart, TrendingUp } from "lucide-react";

const NAV_ITEMS = [
  {
    href: "/smart-momentum",
    label: "Momentum",
    icon: TrendingUp,
    match: (path: string) => path === "/" || path.startsWith("/smart-momentum"),
  },
  {
    href: "/new-pools",
    label: "New Pools",
    icon: Clock,
    match: (path: string) => path.startsWith("/new-pools"),
  },
  {
    href: "/portfolio",
    label: "Portfolio",
    icon: PieChart,
    match: (path: string) => path.startsWith("/portfolio"),
  },
  {
    href: "/settings",
    label: "Alerts",
    icon: Bell,
    match: (path: string) => path.startsWith("/settings"),
  },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname() || "/";

  return (
    <nav
      aria-label="Mobile Navigation"
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-zinc-800 bg-[#090A0D]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid h-14 grid-cols-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-1 font-mono text-[10px] font-medium transition-colors ${
                active
                  ? "text-emerald-400"
                  : "text-zinc-500 hover:text-zinc-200"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
