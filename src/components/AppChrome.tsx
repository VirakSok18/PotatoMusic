"use client";

import { usePathname } from "next/navigation";
import { DynamicAccent } from "@/components/DynamicAccent";
import { HomeLyricsPanel } from "@/components/HomeSidePanels";
import { LeftNavRail } from "@/components/LeftNavRail";
import { MiniPlayer } from "@/components/MiniPlayer";
import { PlayerProvider } from "@/components/PlayerContext";
import { TrackContextMenu } from "@/components/TrackContextMenu";
import { VinylPlayer } from "@/components/VinylPlayer";

export function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (
    pathname === "/hud" ||
    pathname === "/spotlight" ||
    pathname === "/lyrics-overlay"
  ) {
    return <>{children}</>;
  }

  return (
    <PlayerProvider>
      <DynamicAccent />
      <div className="relative z-10 flex min-h-dvh flex-col">
        {/* Mobile-only iOS status bar safe-area guard */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-30 h-[env(safe-area-inset-top)] bg-[#0a0a0c]/85 backdrop-blur-md lg:hidden"
        />
        <LeftNavRail />
        <HomeLyricsPanel />
        <main className="flex-1 pb-36 pt-[calc(1rem+env(safe-area-inset-top))] lg:pb-28 lg:pl-20 lg:pt-4 2xl:pr-72">
          {children}
        </main>
        <MiniPlayer />
      </div>
      <VinylPlayer />
      <TrackContextMenu />
    </PlayerProvider>
  );
}
