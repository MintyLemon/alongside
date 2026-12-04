"use client";

import { Avatar } from "@/components/avatar";
import { Wordmark } from "@/components/wordmark";
import { shortCityLabel } from "@/lib/cities";
import { CalendarDays, House, Plane, Settings, SunMedium, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/home", label: "Home", icon: House },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/trips", label: "Trips", icon: Plane },
  { href: "/availability", label: "Free", icon: SunMedium },
  { href: "/friends", label: "Friends", icon: Users },
];

function isCurrent(path: string, href: string) {
  if (href === "/home") return path === "/home";
  if (href === "/calendar") return path.startsWith("/calendar") || path.startsWith("/events");
  if (href === "/trips") return path.startsWith("/trips");
  if (href === "/availability") return path.startsWith("/availability") || path.startsWith("/overlap");
  if (href === "/friends") return path.startsWith("/friends") || path.startsWith("/groups");
  return path === href;
}

export function AppNav({
  variant,
  name,
  city,
}: {
  variant: "side" | "bottom";
  name: string;
  city: string | null;
}) {
  const path = usePathname();
  if (variant === "bottom") {
    return (
      <nav
        className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card/95 px-2 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
        aria-label="Primary"
      >
        <ul className="grid grid-cols-5">
          {links.map((link) => {
            const Icon = link.icon;
            const current = isCurrent(path, link.href);
            return (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={`flex flex-col items-center gap-1 rounded-xl px-1 py-1 text-[0.7rem] ${current ? "text-primary" : "text-muted-foreground"}`}
                >
                  <Icon className="size-5" />
                  {link.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <Link href="/home" className="px-2">
        <Wordmark />
      </Link>
      <nav className="mt-8 grid gap-1" aria-label="Primary">
        {links.map((link) => {
          const Icon = link.icon;
          const current = isCurrent(path, link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={current ? "page" : undefined}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium ${current ? "bg-primary text-primary-foreground" : "hover:bg-paper-deep"}`}
            >
              <Icon className="size-4" />
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-6 grid gap-2 px-2">
        <Link
          href="/events/new"
          className="rounded-2xl bg-foreground px-3 py-2.5 text-center text-sm font-medium text-background"
        >
          New plan
        </Link>
        <Link href="/trips/new" className="text-center text-sm text-muted-foreground hover:text-foreground">
          or post a trip
        </Link>
      </div>
      <div className="mt-auto grid gap-3 px-2 pt-6">
        <Link href="/settings" className="flex min-w-0 items-center gap-3 rounded-2xl px-1 py-1 hover:bg-paper-deep">
          <Avatar name={name} />
          <span className="min-w-0 flex-1 overflow-hidden">
            <span className="block truncate text-sm font-medium" title={name}>
              {name}
            </span>
            <span className="block truncate text-xs text-muted-foreground" title={city || undefined}>
              {city ? shortCityLabel(city) : "Add your city"}
            </span>
          </span>
          <Settings className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      </div>
    </div>
  );
}
