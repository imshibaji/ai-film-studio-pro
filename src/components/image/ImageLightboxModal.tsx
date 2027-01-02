import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, Crop, Download, Hand, Lock, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";
import { exportCroppedPngDataUrl, NormalizedCropRect, triggerDataUrlDownload } from "./cropImageHelper";

export interface LightboxImageItem {
  imageUrl: string;
  title: string;
  positivePrompt?: string;
  negativePrompt?: string;
  category?: string;
  folderPath?: string;
  savedFileName?: string;
  providerName?: string;
  modelName?: string;
  aspectRatio?: string;
  resolution?: string;
  steps?: number;
  cfgScale?: number;
  seed?: string | number;
  rawAsset?: any;
}

interface ImageLightboxModalProps {
  item: LightboxImageItem | null;
  bn: boolean;
  onClose: () => void;
  onLockBaseFace?: (asset: any) => void;
}

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 10;

const clampZoom = (z: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(z.toFixed(2))));

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  item,
  bn,
  onClose,
  onLockBaseFace,
}) => {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [toolMode, setToolMode] = useState<"pan" | "crop">("pan");
  const [isPanning, setIsPanning] = useState(false);
  const [cropRect, setCropRect] = useState<NormalizedCropRect | null>(null);
  const [cropStatus, setCropStatus] = useState<string>("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const cropStartRef = useRef<{ x: number; y: number } | null>(null);

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  useEffect(() => {
    resetView();
    setToolMode("pan");
    setCropRect(null);
    setCropStatus("");
    setCopiedKey(null);
  }, [item?.imageUrl]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "+" || e.key === "=") setZoom((z) => clampZoom(z < 2 ? z + 0.25 : z + 0.5));
      if (e.key === "-") setZoom((z) => clampZoom(z <= 2 ? z - 0.25 : z - 0.5));
      if (e.key === "0") resetView();
      if (e.key.toLowerCase() === "h") setToolMode("pan");
      if (e.key.toLowerCase() === "c") setToolMode("crop");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

  if (!item) return null;

  const copyText = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey((p) => (p === key ? null : p)), 1500);
  };

  const getNormalizedPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = imgRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return {
      x: Math.max(0, Math.min(1, (clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (clientY - r.top) / r.height)),
    };
  };

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 1.15 : 0.87;
    setZoom((z) => clampZoom(z * delta));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (toolMode === "pan") {
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
      setIsPanning(true);
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    const pt = getNormalizedPoint(e.clientX, e.clientY);
    if (!pt) return;
    cropStartRef.current = pt;
    setCropRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
    setCropStatus("");
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (toolMode === "pan" && panStartRef.current) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
      return;
    }
    if (toolMode === "crop" && cropStartRef.current) {
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      if (!pt) return;
      const sx = cropStartRef.current.x;
      const sy = cropStartRef.current.y;
      setCropRect({
        x: Math.min(sx, pt.x),
        y: Math.min(sy, pt.y),
        w: Math.abs(pt.x - sx),
        h: Math.abs(pt.y - sy),
      });
    }
  };

  const handlePointerUp = () => {
    panStartRef.current = null;
    cropStartRef.current = null;
    setIsPanning(false);
    setCropRect((r) => (r && (r.w < 0.01 || r.h < 0.01) ? null : r));
  };

  const handleDownloadCrop = () => {
    if (!imgRef.current || !cropRect) return;
    const out = exportCroppedPngDataUrl(imgRef.current, cropRect);
    if (!out) {
      setCropStatus(
        bn
          ? "ক্রপ এক্সপোর্ট ব্যর্থ হয়েছে (লোকাল/CORS ইমেজ চেক করুন)।"
          : "Crop export failed (check CORS or local file access)."
      );
      return;
    }
    const base = (item.savedFileName || item.title || "image")
      .replace(/\.prompt\.txt$/i, "")
      .replace(/\.[a-z0-9]{2,5}$/i, "")
      .replace(/[^a-z0-9_-]+/gi, "_")
      .slice(0, 40);
    triggerDataUrlDownload(out.dataUrl, `${base}_crop_${out.width}x${out.height}.png`);
    setCropStatus(bn ? `ক্রপড PNG ডাউনলোড হয়েছে (${out.width}×${out.height}px)` : `Downloaded crop (${out.width}×${out.height}px)`);
  };

  const cropPxLabel = (() => {
    const el = imgRef.current;
    if (!el || !cropRect || !el.naturalWidth || !el.naturalHeight) return "";
    return `${Math.round(cropRect.w * el.naturalWidth)} × ${Math.round(cropRect.h * el.naturalHeight)} px`;
  })();

  const canLockFace =
    item.rawAsset?.assetCategory === "character_sheet" &&
    Boolean(item.imageUrl) &&
    typeof onLockBaseFace === "function";

  const metaRows: Array<{ label: string; value: string }> = [
    item.providerName ? { label: bn ? "প্রোভাইডার" : "Provider", value: item.providerName } : null,
    item.modelName ? { label: bn ? "মডেল" : "Model", value: item.modelName } : null,
    item.aspectRatio ? { label: bn ? "রেশিও" : "Aspect Ratio", value: item.aspectRatio } : null,
    item.resolution ? { label: bn ? "সাইজ" : "Resolution", value: item.resolution } : null,
    typeof item.steps === "number" ? { label: "Steps", value: String(item.steps) } : null,
    typeof item.cfgScale === "number" ? { label: "CFG", value: String(item.cfgScale) } : null,
    item.seed !== undefined && item.seed !== "" ? { label: "Seed", value: String(item.seed) } : null,
    item.savedFileName ? { label: bn ? "ফাইল" : "File", value: item.savedFileName } : null,
  ].filter(Boolean) as Array<{ label: string; value: string }>;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="theme-surface fixed inset-0 z-[100] flex flex-col backdrop-blur-sm"
      onClick={onClose}
    >
      {/* Top Toolbar */}
      <div
        className="theme-surface-alt flex flex-wrap items-center justify-between gap-2 border-b theme-border px-4 py-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <h3 className="theme-text truncate text-sm font-bold">{item.title}</h3>
          <p className="theme-accent-text truncate font-mono text-[10px]">
            {(item.folderPath || item.category || "03_images/").replace("03_images/", "")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Hand vs Crop Mode */}
          <button
            type="button"
            onClick={() => setToolMode("pan")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
              toolMode === "pan" ? "theme-accent-badge" : "theme-btn-icon"
            }`}
            title={bn ? "হ্যান্ড মুভ / প্যান (H)" : "Hand Move / Pan (H)"}
          >
            <Hand className="h-3.5 w-3.5" />
            {bn ? "হ্যান্ড" : "Hand"}
          </button>
          <button
            type="button"
            onClick={() => setToolMode("crop")}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
              toolMode === "crop" ? "theme-accent-badge" : "theme-btn-icon"
            }`}
            title={bn ? "ফ্রি ক্রপ (C)" : "Free Crop (C)"}
          >
            <Crop className="h-3.5 w-3.5" />
            {bn ? "ক্রপ" : "Crop"}
          </button>

          {/* Zoom Controls */}
          <div className="mx-1 flex items-center gap-1 border-l border-r theme-border px-2">
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z <= 2 ? z - 0.25 : z - 0.5))}
              className="theme-btn-icon rounded-lg p-1.5"
              title={bn ? "জুম আউট (-)" : "Zoom Out (-)"}
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.05}
              value={zoom}
              onChange={(e) => setZoom(clampZoom(Number(e.target.value)))}
              className="w-20 accent-teal-400"
              aria-label="Zoom level"
            />
            <span className="theme-text min-w-[46px] text-center font-mono text-xs font-semibold">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => clampZoom(z < 2 ? z + 0.25 : z + 0.5))}
              className="theme-btn-icon rounded-lg p-1.5"
              title={bn ? "জুম ইন (+)" : "Zoom In (+)"}
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={resetView}
              className="theme-btn-icon inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold"
              title={bn ? "ফিট রিসেট (0)" : "Reset View (0)"}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Fit
            </button>
          </div>

          {cropRect && (
            <>
              <button
                type="button"
                onClick={handleDownloadCrop}
                className="theme-accent-badge inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                {bn ? "ক্রপ সেভ" : "Save Crop"}
              </button>
              <button
                type="button"
                onClick={() => { setCropRect(null); setCropStatus(""); }}
                className="theme-btn-icon rounded-lg px-2 py-1.5 text-[11px] font-semibold"
              >
                {bn ? "ক্লিয়ার" : "Clear"}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="theme-modal-close ml-1 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            title={bn ? "বন্ধ করুন (Esc)" : "Close (Esc)"}
          >
            <X className="h-4 w-4" />
            {bn ? "বন্ধ করুন" : "Close"}
          </button>
        </div>
      </div>

      {/* Main Content: Pan/Zoom/Crop Canvas + Details Panel */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          onWheel={handleStageWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`theme-canvas-stage relative flex min-h-[300px] select-none items-center justify-center overflow-hidden p-4 lg:col-span-8 ${
            toolMode === "crop"
              ? "cursor-crosshair"
              : isPanning
              ? "cursor-grabbing"
              : "cursor-grab"
          }`}
        >
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: "center center",
              transition: isPanning ? "none" : "transform 90ms ease-out",
            }}
            className="relative inline-block"
          >
            <img
              ref={imgRef}
              src={item.imageUrl}
              alt={item.title}
              draggable={false}
              className="block max-h-[82vh] max-w-full rounded-lg object-contain shadow-2xl"
            />
            {cropRect && (
              <div
                style={{
                  left: `${cropRect.x * 100}%`,
                  top: `${cropRect.y * 100}%`,
                  width: `${cropRect.w * 100}%`,
                  height: `${cropRect.h * 100}%`,
                }}
                className="pointer-events-none absolute border-2 border-teal-400 bg-teal-400/10 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
              >
                {cropPxLabel && (
                  <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-teal-200">
                    {cropPxLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-slate-950/80 px-2.5 py-1 text-[10px] font-medium text-slate-200 backdrop-blur">
            {toolMode === "crop"
              ? bn
                ? "ড্র্যাগ করে ক্রপ এরিয়া সিলেক্ট করুন · Save Crop চাপলে PNG সেভ হবে"
                : "Drag on image to select crop area · Click Save Crop for PNG"
              : bn
              ? "ড্র্যাগ করে ছবি মুভ করুন · মাউস হুইল দিয়ে জুম (25%–1000%)"
              : "Drag to pan · Scroll wheel to zoom (25%–1000%)"}
          </div>
          {cropStatus && (
            <div className="pointer-events-none absolute bottom-3 right-3 rounded-lg border border-teal-500/40 bg-slate-950/90 px-2.5 py-1 text-[10px] font-semibold text-teal-200">
              {cropStatus}
            </div>
          )}
        </div>

        <div className="theme-surface flex flex-col gap-3 overflow-y-auto border-t theme-border p-4 lg:col-span-4 lg:border-l lg:border-t-0">
          {metaRows.length > 0 && (
            <div className="theme-surface-inset grid grid-cols-2 gap-2 rounded-xl border theme-border p-3">
              {metaRows.map((m) => (
                <div key={m.label} className="min-w-0">
                  <p className="theme-text-subtle text-[9.5px] font-semibold uppercase tracking-wide">{m.label}</p>
                  <p className="theme-text truncate font-mono text-[11px]">{m.value}</p>
                </div>
              ))}
            </div>
          )}

          {item.positivePrompt && (
            <div className="theme-positive-box rounded-xl p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="theme-positive-label text-[10px] font-bold uppercase tracking-wider">
                  {bn ? "পজিটিভ প্রম্পট" : "Positive Prompt"}
                </span>
                <button
                  type="button"
                  onClick={() => copyText("pos", item.positivePrompt || "")}
                  className="theme-btn-icon inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold"
                >
                  {copiedKey === "pos" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "pos" ? (bn ? "কপি হয়েছে" : "Copied") : "Copy"}
                </button>
              </div>
              <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap font-mono text-[10.5px] leading-relaxed">
                {item.positivePrompt}
              </pre>
            </div>
          )}

          {item.negativePrompt && (
            <div className="theme-negative-box rounded-xl p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="theme-negative-label text-[10px] font-bold uppercase tracking-wider">
                  {bn ? "নেগেটিভ প্রম্পট" : "Negative Prompt"}
                </span>
                <button
                  type="button"
                  onClick={() => copyText("neg", item.negativePrompt || "")}
                  className="theme-btn-icon inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold"
                >
                  {copiedKey === "neg" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "neg" ? (bn ? "কপি হয়েছে" : "Copied") : "Copy"}
                </button>
              </div>
              <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap font-mono text-[10px] leading-relaxed">
                {item.negativePrompt}
              </pre>
            </div>
          )}

          {canLockFace && (
            <button
              type="button"
              onClick={() => {
                onLockBaseFace?.(item.rawAsset);
                onClose();
              }}
              className="theme-accent-badge inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition hover:opacity-90"
            >
              <Lock className="h-3.5 w-3.5" />
              {bn ? "ক্যারেক্টার Base Face হিসেবে লক করুন" : "Lock as Character Base Face"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
