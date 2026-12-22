"use client";

import { motion } from "framer-motion";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Gamepad2, Search, X } from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { usePlayer } from "@/components/PlayerContext";

const NAV_TABS = [
  { value: "/", label: "Home" },
  { value: "/explore", label: "Explore" },
  { value: "/library", label: "Library" },
];

function getTabValue(pathname: string): string {
  if (pathname.startsWith("/explore")) return "/explore";
  if (pathname.startsWith("/library")) return "/library";
  return "/";
}

function NavbarInner() {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { gamingMode, toggleGamingMode } = usePlayer();
  const urlQ = searchParams.get("q") || "";

  const [query, setQuery] = useState(urlQ);
  const [activeTab, setActiveTab] = useState(() => getTabValue(pathname));

  useEffect(() => {
    setQuery(urlQ);
  }, [urlQ]);

  useEffect(() => {
    setActiveTab(getTabValue(pathname));
  }, [pathname]);

  useEffect(() => {
    NAV_TABS.forEach((t) => router.prefetch(t.value));
  }, [router]);

  function handleSearchChange(val: string) {
    setQuery(val);
    const trimmed = val.trim();
    if (trimmed) {
      router.replace(`/?q=${encodeURIComponent(trimmed)}`);
    } else if (pathname === "/") {
      router.replace("/");
    }
  }

  function handleTabChange(nextVal: string) {
    setActiveTab(nextVal);
    router.push(nextVal);
  }

  return (
    <header className="pointer-events-none fixed inset-x-0 top-4 z-30 flex justify-center px-6 2xl:pl-72 2xl:pr-72">
      <div
        className="pointer-events-auto grid h-14 w-full max-w-4xl grid-cols-[auto_1fr_auto] items-center gap-6 rounded-2xl px-5 shadow-[0_16px_48px_rgba(0,0,0,0.55)]"
        style={{
          background:
            "linear-gradient(to bottom, rgba(10, 10, 12, 0.85) 0%, rgba(10, 10, 12, 0.55) 65%, rgba(10, 10, 12, 0.25) 100%)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
        }}
      >
        {/* Left: Brand */}
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <img
            src="/potato-mascot.svg"
            alt="PotatoMusic"
            className="h-7 w-7 rounded-full"
          />
          <span className="hidden text-[15px] font-bold tracking-tight text-white md:inline">
            Potato<span className="text-[#38bdf8]">Music</span>
          </span>
        </Link>

        {/* Center: Focal Search Bar (Spotify-style) */}
        <div className="relative mx-auto w-full max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearchChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                handleSearchChange("");
                e.currentTarget.blur();
              }
            }}
            placeholder="What do you want to play?"
            className="h-9 w-full rounded-full bg-white/[0.07] pl-10 pr-8 text-[13px] text-white placeholder-white/40 transition-colors focus:bg-white/[0.12] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => handleSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-white/45 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Right: Clean Minimal Nav Links + Game Icon */}
        <div className="flex items-center gap-5">
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-5 lg:flex"
          >
            {NAV_TABS.map((tab) => {
              const isActive = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => handleTabChange(tab.value)}
                  className={`relative py-1 text-[13px] font-semibold transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-white/45 hover:text-white/85"
                  }`}
                >
                  {tab.label}
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-dot"
                      transition={{
                        type: "spring",
                        stiffness: 420,
                        damping: 32,
                      }}
                      className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#38bdf8]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={toggleGamingMode}
            title={
              gamingMode
                ? "Gaming Mode ON (low GPU/CPU)"
                : "Enable Gaming Mode (low GPU/CPU)"
            }
            aria-label="Toggle Gaming Mode"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors ${
              gamingMode
                ? "bg-[#38bdf8]/20 text-[#38bdf8]"
                : "text-white/45 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}

export function Navbar() {
  return (
    <Suspense fallback={<div className="h-16" />}>
      <NavbarInner />
    </Suspense>
  );
}
