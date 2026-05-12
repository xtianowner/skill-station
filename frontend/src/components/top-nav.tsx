"use client";

// Phase 2: minimalism top nav.
// - sticky, slim (h-14), subtle bottom border
// - active link state via usePathname
// - locale switcher on the right (zh/en)

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";

import { cn } from "@/lib/utils";
import { useLocale, type Locale } from "@/lib/i18n";

function NavLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        // Phase 2 polish: wider hit area + visual breathing room around each
        // nav link so they don't touch neighboring links or the logo.
        "relative px-2 py-1.5 text-sm transition-colors duration-150",
        "hover:text-foreground",
        active
          ? "text-foreground font-medium"
          : "text-muted-foreground"
      )}
    >
      {label}
      <span
        aria-hidden
        className={cn(
          "absolute left-2 right-2 -bottom-[6px] h-[2px] rounded-full transition-opacity duration-150",
          active ? "bg-primary opacity-100" : "opacity-0"
        )}
      />
    </Link>
  );
}

function LocaleSwitcher() {
  const { locale, setLocale, t } = useLocale();
  const next: Locale = locale === "zh" ? "en" : "zh";
  const label = locale === "zh" ? "中文" : "EN";
  return (
    <button
      type="button"
      onClick={() => setLocale(next)}
      aria-label={t.nav.langLabel}
      className={cn(
        // Phase 2 polish: a bit more padding so the icon + label don't crowd
        // the rounded border.
        "inline-flex items-center gap-1.5 rounded-md border border-border",
        "px-3 py-1.5 text-xs text-muted-foreground",
        "hover:text-foreground hover:bg-secondary transition-colors duration-150",
        "cursor-pointer"
      )}
    >
      <Languages className="h-3.5 w-3.5" />
      <span className="tabular-nums">{label}</span>
    </button>
  );
}

export function TopNav() {
  const pathname = usePathname();
  const { t } = useLocale();

  const links = [
    { href: "/", label: t.nav.skills },
    { href: "/clients", label: t.nav.clients },
    { href: "/manifest", label: t.nav.manifest },
    { href: "/settings", label: t.nav.settings },
  ];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname?.startsWith(href) ?? false;

  return (
    <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-sm border-b border-border">
      {/* Responsive: keep slim h-14 on >=sm; on narrow widths allow content
          to wrap into two soft rows (logo+switcher on top, links below) by
          relaxing the fixed height and reducing horizontal padding/gaps. */}
      <nav
        className={cn(
          // Phase 2 polish: align horizontal padding with main content gutter
          // (px-5 sm:px-8) so logo / locale switcher don't kiss the viewport
          // edges; bumped link gap so labels don't crowd each other.
          "max-w-6xl mx-auto px-5 sm:px-8",
          "flex flex-wrap items-center gap-x-5 gap-y-2 sm:gap-x-7",
          "min-h-14 py-2 sm:py-0"
        )}
      >
        <Link
          href="/"
          className="font-semibold text-foreground tracking-tight text-[15px] shrink-0"
        >
          skill-station
        </Link>
        <div className="flex items-center gap-x-5 gap-y-1.5 sm:gap-x-6 flex-wrap order-3 sm:order-2 w-full sm:w-auto">
          {links.map((l) => (
            <NavLink
              key={l.href}
              href={l.href}
              label={l.label}
              active={isActive(l.href)}
            />
          ))}
        </div>
        <div className="ml-auto order-2 sm:order-3 shrink-0">
          <LocaleSwitcher />
        </div>
      </nav>
    </header>
  );
}
