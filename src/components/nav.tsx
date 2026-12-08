"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/actions/auth";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/roadmaps/ai-engineer", label: "AI Engineering" },
  { href: "/roadmaps/competitive-programming", label: "Competitive Programming" },
  { href: "/guides", label: "Guides" },
  { href: "/accounts", label: "Accounts" },
];

export function Nav() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  // Menu is "open" only for the path it was opened on, so navigating closes it without an effect.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (pathname === "/login") return null;

  return (
    <header className="fixed inset-x-0 top-0 z-50 flex justify-center px-4 pt-4">
      <motion.nav
        initial={{ y: -40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "flex w-full max-w-6xl items-center justify-between rounded-full px-4 py-2.5 transition-all duration-500",
          scrolled ? "glass shadow-xl shadow-black/10" : "border border-transparent",
        )}
      >
        <Link href="/" className="focus-ring group flex items-center gap-2.5 rounded-full pl-1 pr-3">
          <span className="relative grid size-8 place-items-center rounded-full bg-paper font-mono text-[11px] font-bold text-ink transition-transform duration-500 group-hover:rotate-[360deg]">
            FK
          </span>
          <span className="whitespace-nowrap text-base font-semibold tracking-tight">My Roadmaps</span>
        </Link>

        <div className="hidden items-center gap-1 xl:flex">
          {links.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} className="focus-ring relative whitespace-nowrap rounded-full px-3.5 py-2 text-sm text-fog transition-colors hover:text-paper">
                {active && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-paper/[0.08]" transition={{ type: "spring", bounce: 0.25, duration: 0.6 }} />
                )}
                <span className={cn("relative", active && "text-paper")}>{l.label}</span>
              </Link>
            );
          })}
        </div>

        <div className="hidden items-center gap-2 xl:flex">
          <Link href="/guides/new" className="focus-ring whitespace-nowrap rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink transition hover:opacity-85">
            + New guide
          </Link>
          <form action={logout}>
            <button className="focus-ring whitespace-nowrap rounded-full px-3 py-2 text-sm text-fog hover:text-paper">Log out</button>
          </form>
        </div>

        <button className="focus-ring rounded-full p-2 xl:hidden" onClick={() => setOpenAt(open ? null : pathname)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="glass absolute inset-x-4 top-20 flex flex-col gap-1 rounded-3xl p-3 xl:hidden"
          >
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-2xl px-4 py-3 text-lg hover:bg-paper/5">{l.label}</Link>
            ))}
            <Link href="/guides/new" className="rounded-2xl px-4 py-3 text-lg text-acid-ink">+ New guide</Link>
            <form action={logout}><button className="w-full rounded-2xl px-4 py-3 text-left text-lg text-fog">Log out</button></form>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
