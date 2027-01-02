import React, { useEffect, useRef, useState } from "react";
import { Activity, CheckCircle2, Cpu, HardDrive, Loader2, Zap } from "lucide-react";
import { ApiProviderConfig, Language } from "../types/studio";
import {
  isAutoUnloadEnabled,
  setAutoUnloadEnabled,
  unloadAllLocalModels,
} from "../utils/localModelUnload";
import { getSystemMetrics, isTauriRuntime, SystemMetrics } from "../utils/tauri";

interface SystemPerfPillProps {
  language: Language;
  providers?: ApiProviderConfig[];
}

interface PerfSnapshot {
  osMetrics: SystemMetrics | null;
  heapUsedMb: number | null;
  heapLimitMb: number | null;
  cpuCores: number;
  uiSmoothness: "Smooth" | "Busy" | "Heavy";
  fps: number;
}

function CalmBar({ percent, warnAt = 78, highAt = 92 }: { percent: number; warnAt?: number; highAt?: number }) {
  const clamped = Math.max(2, Math.min(100, percent));
  const color =
    percent >= highAt
      ? "bg-rose-400"
      : percent >= warnAt
      ? "bg-amber-400"
      : "bg-emerald-400";
  return (
    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export const SystemPerfPill: React.FC<SystemPerfPillProps> = ({
  language,
  providers = [],
}) => {
  const bn = language === "bn";
  const [open, setOpen] = useState(false);
  const [autoUnload, setAutoUnload] = useState<boolean>(() => isAutoUnloadEnabled());
  const [freeing, setFreeing] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const [perf, setPerf] = useState<PerfSnapshot>({
    osMetrics: null,
    heapUsedMb: null,
    heapLimitMb: null,
    cpuCores: typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4,
    uiSmoothness: "Smooth",
    fps: 60,
  });

  useEffect(() => {
    const sync = () => setAutoUnload(isAutoUnloadEnabled());
    window.addEventListener("afas_auto_unload_updated", sync);
    return () => window.removeEventListener("afas_auto_unload_updated", sync);
  }, []);

  useEffect(() => {
    let mounted = true;
    let frames = 0;
    let lastTime = performance.now();
    let rafId = 0;

    const tick = () => {
      frames += 1;
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const sample = async () => {
      const now = performance.now();
      const elapsedSec = Math.max(0.5, (now - lastTime) / 1000);
      const measuredFps = Math.min(60, Math.max(10, Math.round(frames / elapsedSec)));
      frames = 0;
      lastTime = now;

      const mem = (performance as unknown as { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
      const heapUsedMb = mem ? Math.round(mem.usedJSHeapSize / (1024 * 1024)) : null;
      const heapLimitMb = mem ? Math.round(mem.jsHeapSizeLimit / (1024 * 1024)) : null;

      let osMetrics: SystemMetrics | null = null;
      if (isTauriRuntime()) {
        try {
          osMetrics = await getSystemMetrics();
        } catch {
          osMetrics = null;
        }
      }

      if (!mounted) return;
      const uiSmoothness: PerfSnapshot["uiSmoothness"] =
        measuredFps >= 42 ? "Smooth" : measuredFps >= 24 ? "Busy" : "Heavy";

      setPerf({
        osMetrics,
        heapUsedMb,
        heapLimitMb,
        cpuCores: typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4,
        uiSmoothness,
        fps: measuredFps,
      });
    };

    void sample();
    const interval = window.setInterval(() => {
      void sample();
    }, 3000);

    return () => {
      mounted = false;
      cancelAnimationFrame(rafId);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  const handleFreeVram = async () => {
    setFreeing(true);
    setStatusNote("");
    try {
      const results = await unloadAllLocalModels(providers);
      const okCount = results.filter((r) => r.ok).length;
      setStatusNote(
        results.length === 0
          ? bn
            ? "কোনো সক্রিয় লোকাল প্রোভাইডার নেই।"
            : "No active local providers configured."
          : okCount > 0
          ? bn
            ? `${okCount}টি লোকাল মডেল আনলোড করে মেমরি ফ্রি করা হয়েছে।`
            : `Freed memory on ${okCount} local provider(s).`
          : bn
          ? "আনলোড সিগন্যাল পাঠানো হয়েছে (চলমান সার্ভার পাওয়া যায়নি)।"
          : "Unload signal sent (no reachable local unload API)."
      );
    } finally {
      setFreeing(false);
    }
  };

  const cpuPct = perf.osMetrics?.cpu_percent ?? null;
  const ramPct = perf.osMetrics?.ram_percent ?? null;
  const ramUsed = perf.osMetrics?.ram_used_gb ?? null;
  const ramTotal = perf.osMetrics?.ram_total_gb ?? null;
  const diskFree = perf.osMetrics?.disk_free_gb ?? null;
  const diskTotal = perf.osMetrics?.disk_total_gb ?? null;
  const diskUsedPct =
    diskFree !== null && diskTotal !== null && diskTotal > 0
      ? Math.round(((diskTotal - diskFree) / diskTotal) * 100)
      : null;

  const isHeavy = (cpuPct !== null && cpuPct >= 92) || (ramPct !== null && ramPct >= 92) || perf.uiSmoothness === "Heavy";
  const isBusy = (cpuPct !== null && cpuPct >= 75) || (ramPct !== null && ramPct >= 80) || perf.uiSmoothness === "Busy";

  const pillColor = isHeavy
    ? "border-rose-500/35 bg-rose-500/10 text-rose-300"
    : isBusy
    ? "border-amber-500/35 bg-amber-500/10 text-amber-300"
    : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300";

  const statusLabel = isHeavy
    ? bn ? "ভারী" : "Heavy"
    : isBusy
    ? bn ? "ব্যস্ত" : "Busy"
    : bn ? "স্মুথ" : "Normal";

  const compactText =
    cpuPct !== null && ramPct !== null
      ? `CPU ${Math.round(cpuPct)}% · RAM ${Math.round(ramPct)}%`
      : perf.heapUsedMb !== null
      ? `${perf.heapUsedMb} MB`
      : statusLabel;

  return (
    <div ref={containerRef} className="relative hidden shrink-0 md:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 font-mono text-[10.5px] font-semibold transition hover:brightness-110 ${pillColor}`}
        title={
          bn
            ? "সিস্টেম পারফরম্যান্স (CPU, RAM, Disk) ও লোকাল মডেল আনলোড"
            : "System Performance (CPU, RAM, Disk) & Local Model Unload"
        }
      >
        <Activity className="h-3.5 w-3.5 shrink-0" />
        <span>{compactText}</span>
      </button>

      {open && (
        <div className="absolute right-0 top-10 z-50 w-[340px] sm:w-[360px] rounded-2xl border border-slate-700 bg-slate-900 p-4 text-xs shadow-2xl">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap font-bold text-slate-100">
              <Cpu className="h-3.5 w-3.5 text-teal-400" />
              {bn ? "সিস্টেম পারফরম্যান্স" : "System Performance"}
            </span>
            <span className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-bold ${pillColor}`}>
              {statusLabel} · {perf.fps} FPS
            </span>
          </div>

          <div className="space-y-2.5 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-[11px]">
            {/* CPU */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {bn ? "CPU ব্যবহার" : "CPU Usage"} ({perf.cpuCores} {bn ? "কোর" : "cores"})
                </span>
                <span className="shrink-0 whitespace-nowrap font-mono font-bold text-slate-100">
                  {cpuPct !== null ? `${cpuPct.toFixed(1)}%` : bn ? "স্বাভাবিক" : "Normal"}
                </span>
              </div>
              {cpuPct !== null && <CalmBar percent={cpuPct} warnAt={75} highAt={92} />}
            </div>

            {/* RAM */}
            <div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">{bn ? "RAM ব্যবহার" : "RAM Usage"}</span>
                <span className="shrink-0 whitespace-nowrap font-mono font-bold text-slate-100">
                  {ramPct !== null && ramUsed !== null && ramTotal !== null
                    ? `${ramPct.toFixed(0)}% (${ramUsed}/${ramTotal} GB)`
                    : perf.heapUsedMb !== null
                    ? `${perf.heapUsedMb} MB Heap`
                    : bn ? "স্বাভাবিক (OS)" : "Normal (OS)"}
                </span>
              </div>
              {ramPct !== null && <CalmBar percent={ramPct} warnAt={80} highAt={92} />}
            </div>

            {/* Hard Disk Free */}
            <div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-slate-400">
                  <HardDrive className="h-3 w-3 text-slate-400" />
                  {bn ? "হার্ড ডিস্ক ফাঁকা" : "Disk Available"}
                </span>
                <span className={`font-mono font-bold ${diskFree !== null && diskFree < 10 ? "text-amber-300" : "text-emerald-300"}`}>
                  {diskFree !== null && diskTotal !== null
                    ? `${diskFree.toFixed(1)} GB / ${diskTotal.toFixed(0)} GB`
                    : bn ? "ডেস্কটপ অ্যাপে দেখাবে" : "Desktop app only"}
                </span>
              </div>
              {diskUsedPct !== null && <CalmBar percent={diskUsedPct} warnAt={85} highAt={95} />}
            </div>
          </div>

          <label className="mt-2.5 flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-teal-500/30 bg-teal-500/5 px-2.5 py-2 text-[11px] font-semibold text-slate-200">
            <span>
              {bn ? "কাজ শেষে লোকাল মডেল অটো-আনলোড" : "Auto-unload local models"}
            </span>
            <input
              type="checkbox"
              checked={autoUnload}
              onChange={(e) => {
                setAutoUnload(e.target.checked);
                setAutoUnloadEnabled(e.target.checked);
              }}
              className="h-3.5 w-3.5 accent-teal-500"
            />
          </label>

          <button
            type="button"
            disabled={freeing}
            onClick={() => {
              void handleFreeVram();
            }}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-[11.5px] font-bold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {freeing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5" />
            )}
            {bn ? "এখনই VRAM/RAM ফ্রি করুন" : "Free VRAM / Unload Now"}
          </button>

          {statusNote && (
            <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-slate-700 bg-slate-950/70 px-2 py-1.5 text-[10.5px] text-teal-200">
              <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-teal-400" />
              <span>{statusNote}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
