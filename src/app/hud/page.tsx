"use client";

import {
  Heart,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useState } from "react";

interface HudPayload {
  mode: "play" | "track" | "volume";
  title: string;
  artist: string;
  artwork: string;
  isPlaying: boolean;
  volume: number;
  progress?: number;
  repeat?: "off" | "all" | "one";
  liked?: boolean;
}

function invokeTauri(cmd: string, args?: Record<string, unknown>) {
  const fn = (
    window as unknown as {
      __TAURI__?: {
        core?: {
          invoke?: (c: string, a?: Record<string, unknown>) => Promise<unknown>;
        };
      };
    }
  ).__TAURI__?.core?.invoke;
  if (fn) fn(cmd, args).catch(() => {});
}

export default function HudPage() {
  const [data, setData] = useState<HudPayload>({
    mode: "play",
    title: "PotatoMusic",
    artist: "",
    artwork: "",
    isPlaying: true,
    volume: 50,
    progress: 0,
    repeat: "off",
    liked: false,
  });
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "background",
      "transparent",
      "important"
    );
    document.body.style.setProperty("background", "transparent", "important");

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
    <div className="flex h-screen w-screen items-center justify-center bg-transparent p-1 select-none">
      <div
        onMouseEnter={() => invokeTauri("set_hud_hover", { hovered: true })}
        onMouseLeave={() => invokeTauri("set_hud_hover", { hovered: false })}
        className={`relative flex h-[56px] w-[308px] items-center gap-3 overflow-hidden rounded-full border border-white/15 bg-[#0c0c10]/95 px-3 pr-3.5 text-white shadow-[0_8px_28px_rgba(0,0,0,0.65)] transition-all duration-200 ease-out ${
          visible
            ? "translate-y-0 scale-100 opacity-100"
            : "-translate-y-2 scale-95 opacity-0"
        }`}
      >
        {data.mode === "volume" ? (
          <>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#38bdf8]">
              {data.volume === 0 ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </div>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#38bdf8] transition-[width] duration-75"
                style={{ width: `${Math.max(0, Math.min(100, data.volume))}%` }}
              />
            </div>
            <span className="w-9 shrink-0 text-right font-mono text-xs font-bold tabular-nums text-[#38bdf8]">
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
                className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-white/20"
              />
            ) : (
              <div className="h-9 w-9 shrink-0 rounded-full bg-white/10" />
            )}
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
              <div className="leading-tight">
                <p className="truncate text-[12px] font-bold text-white">
                  {data.title}
                </p>
                {data.artist && (
                  <p className="truncate text-[10px] text-white/55">
                    {data.artist}
                  </p>
                )}
              </div>

              {/* Interactive Draggable Progress Slider with Knob */}
              <div className="relative flex h-3 w-full items-center">
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-[#38bdf8]"
                    style={{
                      width: `${Math.max(0, Math.min(100, data.progress || 0))}%`,
                    }}
                  />
                </div>
                <div
                  className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow"
                  style={{
                    left: `${Math.max(0, Math.min(100, data.progress || 0))}%`,
                  }}
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  value={data.progress || 0}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setData((prev) => ({ ...prev, progress: val }));
                    invokeTauri("hud_action", {
                      action: "seek",
                      value: val,
                    });
                  }}
                  aria-label="Seek"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </div>
            </div>

            {/* Interactive Controls: Heart + Loop + Play/Pause */}
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setData((prev) => ({ ...prev, liked: !prev.liked }));
                  invokeTauri("hud_action", { action: "like" });
                }}
                aria-label="Like"
                className="flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              >
                <Heart
                  className={`h-3.5 w-3.5 ${
                    data.liked
                      ? "fill-[#38bdf8] text-[#38bdf8]"
                      : "text-white/45 hover:text-white"
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  setData((prev) => ({
                    ...prev,
                    repeat:
                      prev.repeat === "off"
                        ? "all"
                        : prev.repeat === "all"
                          ? "one"
                          : "off",
                  }));
                  invokeTauri("hud_action", { action: "repeat" });
                }}
                aria-label="Loop"
                className="flex h-6 w-6 items-center justify-center rounded-full transition-colors hover:bg-white/10"
              >
                {data.repeat === "one" ? (
                  <Repeat1 className="h-3.5 w-3.5 text-[#38bdf8]" />
                ) : data.repeat === "all" ? (
                  <Repeat className="h-3.5 w-3.5 text-[#38bdf8]" />
                ) : (
                  <Repeat className="h-3.5 w-3.5 text-white/35 hover:text-white" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setData((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
                  invokeTauri("hud_action", { action: "togglePlay" });
                }}
                aria-label={data.isPlaying ? "Pause" : "Play"}
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#38bdf8]/20 text-[#38bdf8] transition-colors hover:bg-[#38bdf8] hover:text-[#07131a]"
              >
                {data.isPlaying ? (
                  <Pause className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-3 w-3 fill-current" />
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
