"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Disc3,
  Gamepad2,
  Heart,
  Home,
  Search,
  Sparkles,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";

const NAV_ITEMS = [
  {
    href: "/",
    label: "Home",
    icon: Home,
    match: (p: string) => p === "/",
  },
  {
    href: "/search",
    label: "Search",
    icon: Search,
    match: (p: string) => p.startsWith("/search"),
  },
  {
    href: "/explore",
    label: "Explore",
    icon: Sparkles,
    match: (p: string) => p.startsWith("/explore"),
  },
  {
    href: "/library?tab=recent",
    label: "Library",
    icon: Disc3,
    match: (p: string, tab: string | null) =>
      p === "/library" && tab !== "liked",
  },
  {
    href: "/library?tab=liked",
    label: "Liked",
    icon: Heart,
    match: (p: string, tab: string | null) =>
      p === "/library" && tab === "liked",
  },
];

function LeftNavRailInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const router = useRouter();
  const { gamingMode, toggleGamingMode } = usePlayer();
  const [hovered, setHovered] = useState(false);

  // Prefetch all primary routes immediately so tab switches are instant
  useEffect(() => {
    ["/", "/search", "/explore", "/library"].forEach((route) =>
      router.prefetch(route)
    );
  }, [router]);

  return (
    <>
      {/* Smooth dark gradient backdrop that glides over the content edge on hover (desktop only) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-y-0 left-0 z-30 hidden w-72 bg-gradient-to-r from-black/95 via-black/80 to-transparent transition-opacity duration-300 lg:block ${
          hovered ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`fixed bottom-0 left-0 top-0 z-40 hidden flex-col justify-between py-6 transition-[width] duration-300 ease-out lg:flex ${
          hovered ? "w-56" : "w-20"
        }`}
      >
        {/* Top: Clean Potato Logo only (no competing text) */}
        <div className="px-4">
          <Link
            href="/"
            className="flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-200 hover:scale-105"
          >
            <img
              src="/potato-mascot.svg"
              alt="PotatoMusic"
              className="h-10 w-10 object-contain"
            />
          </Link>
        </div>

        {/* Center: Compact Vertical Nav Icons + Hover Background & Labels */}
        <nav
          aria-label="Primary navigation"
          className="flex flex-col gap-4 px-2.5"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.match(pathname, tabParam);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative flex h-11 items-center gap-3 rounded-xl px-3.5 transition-all duration-200 hover:bg-white/[0.08] ${
                  isActive
                    ? "text-white"
                    : "text-white/50 hover:text-white"
                }`}
              >
                {/* Crisp glowing white vertical indicator bar on the left */}
                <span
                  className={`absolute -left-2.5 top-1/2 h-6 w-[3px] -translate-y-1/2 rounded-r-full transition-all duration-200 ${
                    isActive
                      ? "bg-white opacity-100 shadow-[0_0_10px_rgba(255,255,255,0.7)]"
                      : "bg-white/40 opacity-0 group-hover:opacity-60"
                  }`}
                />

                <Icon
                  strokeWidth={isActive ? 2 : 1.5}
                  className={`h-[22px] w-[22px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                    isActive ? "text-white" : ""
                  }`}
                />

                <span
                  className={`whitespace-nowrap text-sm transition-all duration-200 ${
                    isActive ? "font-semibold text-white" : "font-medium"
                  } ${
                    hovered
                      ? "translate-x-0 opacity-100"
                      : "pointer-events-none -translate-x-2 opacity-0"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom: Gaming Mode Toggle */}
        <div className="px-2.5">
          <button
            type="button"
            onClick={toggleGamingMode}
            title={
              gamingMode
                ? "Gaming Mode ON (low GPU/CPU)"
                : "Enable Gaming Mode (low GPU/CPU)"
            }
            aria-label="Toggle Gaming Mode"
            className={`group flex h-11 w-full items-center gap-3 rounded-xl px-3 transition-colors ${
              gamingMode
                ? "bg-[#38bdf8]/15 text-[#38bdf8]"
                : "text-white/50 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                gamingMode
                  ? "border-[#38bdf8]/50 bg-[#38bdf8]/15"
                  : "border-white/15 bg-white/[0.03] group-hover:border-white/35"
              }`}
            >
              <Gamepad2 strokeWidth={1.5} className="h-4 w-4" />
            </span>
            <span
              className={`whitespace-nowrap text-xs font-medium transition-all duration-200 ${
                hovered
                  ? "translate-x-0 opacity-100"
                  : "pointer-events-none -translate-x-2 opacity-0"
              }`}
            >
              {gamingMode ? "Game ON" : "Game"}
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}

export function LeftNavRail() {
  return (
    <Suspense fallback={null}>
      <LeftNavRailInner />
    </Suspense>
  );
}
