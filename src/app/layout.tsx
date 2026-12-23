import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { DynamicAccent } from "@/components/DynamicAccent";
import { HomeLyricsPanel } from "@/components/HomeSidePanels";
import { LeftNavRail } from "@/components/LeftNavRail";
import { MiniPlayer } from "@/components/MiniPlayer";
import { PlayerProvider } from "@/components/PlayerContext";
import { VinylPlayer } from "@/components/VinylPlayer";

const inter = Inter({ subsets: ["latin"] });

export const viewport: Viewport = {
  themeColor: "#0a0a0c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "PotatoMusic",
  description: "Minimal vinyl music player",
  applicationName: "PotatoMusic",
  appleWebApp: {
    capable: true,
    title: "PotatoMusic",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: "/potato-mascot.svg",
    apple: "/potato-mascot.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${inter.className} min-h-dvh text-[#f4f7fb] antialiased`}
      >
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
        </PlayerProvider>
      </body>
    </html>
  );
}
