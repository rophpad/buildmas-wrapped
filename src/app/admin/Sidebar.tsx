"use client";

import { ArrowUpRight, Coins, CreditCard, Inbox, LayoutDashboard, Link2, ListChecks, LogOut, Menu, Ticket, Users, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/brand";
import { logout } from "../connexion/actions";

const GROUPS = [
  { title: "Pilotage", items: [{ href: "/admin", label: "Vue d'ensemble", icon: LayoutDashboard }] },
  {
    title: "Clients",
    items: [
      { href: "/admin/utilisateurs", label: "Utilisateurs", icon: Users },
      { href: "/admin/credits", label: "Crédits", icon: Coins },
      { href: "/admin/paiements", label: "Paiements", icon: CreditCard },
    ],
  },
  {
    title: "WrapCraft Pro",
    items: [
      { href: "/admin/organisateurs", label: "Organisateurs", icon: Ticket },
      { href: "/admin/demandes", label: "Demandes", icon: Inbox, badge: "requests" as const },
      { href: "/admin/questions", label: "Banque de questions", icon: ListChecks },
    ],
  },
  { title: "Contenu", items: [{ href: "/admin/wraps", label: "Liens partagés", icon: Link2 }] },
];

const ALL = GROUPS.flatMap((g) => g.items);

function activeItem(pathname: string) {
  // The longest matching address wins, so /admin only matches the overview itself.
  return [...ALL].sort((a, b) => b.href.length - a.href.length).find((item) => pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`)));
}

/**
 * The dashboard frame: the dark sidebar (a drawer on a phone), a top bar with
 * the current section, and the page.
 */
export function Dashboard({ email, requests, children }: { email: string; requests: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const current = activeItem(pathname);

  // Leaving a page closes the drawer.
  const [shownFor, setShownFor] = useState(pathname);
  if (shownFor !== pathname) {
    setShownFor(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const sidebar = (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="flex h-16 items-center gap-2.5 px-5">
        <LogoMark className="h-8 w-8 ring-1 ring-white/15" />
        <span className="font-display text-[15px] font-extrabold uppercase tracking-tight">WrapCraft</span>
        <span className="rounded-md bg-brand px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide">Admin</span>
      </div>
      <nav aria-label="Administration" className="flex-1 overflow-y-auto px-3 py-2">
        {GROUPS.map((group) => (
          <div key={group.title} className="mb-5">
            <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">{group.title}</p>
            <ul className="grid gap-0.5">
              {group.items.map((item) => {
                const active = item === current;
                const Icon = item.icon;
                const badge = "badge" in item && item.badge === "requests" ? requests : 0;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`relative flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${active ? "bg-white/10 text-white" : "text-white/65 hover:bg-white/5 hover:text-white"}`}
                    >
                      {active && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-brand" />}
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      {badge > 0 && <span className="rounded-full bg-brand px-1.5 text-[11px] font-bold leading-5">{badge}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 px-2 py-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold uppercase">{email[0]}</span>
          <span className="min-w-0 flex-1 truncate text-sm text-white/80" title={email}>
            {email}
          </span>
        </div>
        <form action={logout}>
          <button className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-white/65 hover:bg-white/5 hover:text-white">
            <LogOut className="h-4 w-4" />
            Se déconnecter
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-admin-bg text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Fermer le menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/50" />
          <aside className="animate-fade-up absolute inset-y-0 left-0 w-72 shadow-float">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-admin-line bg-white/85 px-4 backdrop-blur sm:px-6">
          <button type="button" onClick={() => setOpen(true)} aria-label="Ouvrir le menu" className="-ml-1 grid h-9 w-9 place-items-center rounded-lg hover:bg-admin-bg lg:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <p className="text-sm text-muted">
            Admin <span className="mx-1 text-admin-line">/</span> <span className="font-semibold text-ink">{current?.label ?? "Administration"}</span>
          </p>
          <Link href="/" className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-muted hover:bg-admin-bg hover:text-ink">
            Voir le site
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
