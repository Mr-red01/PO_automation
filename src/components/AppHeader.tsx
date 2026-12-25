"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Building2,
  ClipboardList,
  Database,
  Kanban,
  LogOut,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { AuthContextInfo } from "@/lib/types";

const NAV_ITEMS = [
  { href: "/", label: "Pipeline", icon: Activity },
  { href: "/queue", label: "Queue", icon: Kanban },
  { href: "/erp", label: "ERP", icon: Database },
  { href: "/crm", label: "CRM & Files", icon: Users },
  { href: "/order-log", label: "Order Log", icon: ClipboardList },
  { href: "/catalog", label: "Catalog", icon: BookOpen },
  { href: "/audit", label: "Audit", icon: ShieldCheck },
];

export function AppHeader({ auth }: { auth: AuthContextInfo }) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#080c11]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: Brand + Demo badge */}
        <div className="flex items-center gap-3 shrink-0">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-400/30 bg-emerald-400/10 text-emerald-300 shadow-[0_0_20px_rgba(52,211,153,0.12)]">
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M4 6h16M4 12h10M4 18h16" strokeLinecap="round" />
                <circle cx="18" cy="12" r="2.2" fill="currentColor" />
              </svg>
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold tracking-tight text-slate-100 group-hover:text-emerald-300 transition-colors">
                Oakmere
              </div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                Order Desk
              </div>
            </div>
          </Link>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-mono font-medium uppercase tracking-wider text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Demo data
          </span>
        </div>

        {/* Center: Nav */}
        <nav className="hidden lg:flex items-center gap-1 overflow-x-auto">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/"
                ? pathname === "/" || pathname.startsWith("/pos/")
                : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-emerald-400/12 text-emerald-300 ring-1 ring-inset ring-emerald-400/25"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Company + User + Sign out */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-[11px] text-slate-300">
            <Building2 className="h-3.5 w-3.5 text-emerald-400/80" />
            <span className="font-medium max-w-[140px] truncate">{auth.companyName}</span>
          </div>
          <span className="hidden xl:inline text-[11px] font-mono text-slate-500 max-w-[180px] truncate">
            {auth.email}
          </span>
          <button
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>

      {/* Mobile nav strip */}
      <nav className="flex lg:hidden items-center gap-1 overflow-x-auto border-t border-slate-800/70 px-3 py-1.5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/"
              ? pathname === "/" || pathname.startsWith("/pos/")
              : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                active
                  ? "bg-emerald-400/12 text-emerald-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="h-3 w-3" />
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
