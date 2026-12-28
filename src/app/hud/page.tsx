"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";

interface HudPayload {
  mode: "play" | "track" | "volume";
  title: string;
  artist: string;
  artwork: string;
  isPlaying: boolean;
  volume: number;
}

export default function HudPage() {
  const [data, setData] = useState<HudPayload>({
    mode: "play",
    title: "PotatoMusic",
    artist: "",
    artwork: "",
    isPlaying: true,
    volume: 50,
  });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";

    const win = window as unknown as {
      __updateHud?: (payload: HudPayload) => void;
      __hideHud?: () => void;
    };
    win.__updateHud = (payload: HudPayload) => {
      setData(payload);
      setVisible(true);
    };
    win.__hideHud = () => {
      setVisible(false);
    };
    return () => {
      delete win.__updateHud;
      delete win.__hideHud;
    };
  }, []);

  return (
    <div className="flex h-screen w-screen items-center justify-center bg-transparent p-1.5 select-none">
      <div
        className={`flex h-11 w-[256px] items-center gap-2.5 rounded-full border border-white/15 bg-[#0c0c10]/95 px-2.5 pr-3.5 text-white shadow-[0_8px_28px_rgba(0,0,0,0.65)] transition-all duration-200 ease-out ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "-translate-y-2 scale-95 opacity-0"
        }`}
      >
        {data.mode === "volume" ? (
          <>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#38bdf8]">
              {data.volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </div>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#38bdf8] transition-[width] duration-75"
                style={{ width: `${Math.max(0, Math.min(100, data.volume))}%` }}
              />
            </div>
            <span className="w-8 shrink-0 text-right font-mono text-[11px] font-bold tabular-nums text-[#38bdf8]">
              {data.volume}%
            </span>
          </>
        ) : (
          <>
            {data.artwork ? (
              <img
                src={data.artwork}
                alt=""
                referrerPolicy="no-referrer"
                className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-white/20"
              />
            ) : (
              <div className="h-7 w-7 shrink-0 rounded-full bg-white/10" />
            )}
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[12px] font-bold text-white">
                {data.title}
              </p>
              {data.artist && (
                <p className="truncate text-[10px] text-white/55">
                  {data.artist}
                </p>
              )}
            </div>
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#38bdf8]/15 text-[#38bdf8]">
              {data.isPlaying ? (
                <Pause className="h-3 w-3 fill-current" />
              ) : (
                <Play className="ml-0.5 h-3 w-3 fill-current" />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
