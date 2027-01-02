import React, { useEffect, useState } from "react";
import { Check, Copy, Lock, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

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

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  item,
  bn,
  onClose,
  onLockBaseFace,
}) => {
  const [zoom, setZoom] = useState(1);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setZoom(1);
    setCopiedKey(null);
  }, [item?.imageUrl]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))));
      if (e.key === "-") setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))));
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
      {/* Top Bar */}
      <div
        className="theme-surface-alt flex items-center justify-between gap-3 border-b theme-border px-4 py-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <h3 className="theme-text truncate text-sm font-bold">{item.title}</h3>
          <p className="theme-accent-text truncate font-mono text-[10px]">
            {(item.folderPath || item.category || "03_images/").replace("03_images/", "")}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
            className="theme-btn-icon rounded-lg p-1.5"
            title={bn ? "জুম আউট (-)" : "Zoom Out (-)"}
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="theme-text min-w-[48px] text-center font-mono text-xs font-semibold">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
            className="theme-btn-icon rounded-lg p-1.5"
            title={bn ? "জুম ইন (+)" : "Zoom In (+)"}
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="theme-btn-icon inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Fit
          </button>
          <button
            type="button"
            onClick={onClose}
            className="theme-modal-close ml-2 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition"
            title={bn ? "বন্ধ করুন (Esc)" : "Close (Esc)"}
          >
            <X className="h-4 w-4" />
            {bn ? "বন্ধ করুন" : "Close"}
          </button>
        </div>
      </div>

      {/* Main Content: Zoomable Canvas + Details Panel */}
      <div
        className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="theme-canvas-stage flex min-h-[300px] items-center justify-center overflow-auto p-4 lg:col-span-8">
          <img
            src={item.imageUrl}
            alt={item.title}
            onClick={() => setZoom((z) => (z > 1 ? 1 : 1.75))}
            style={{
              transform: `scale(${zoom})`,
              transformOrigin: "center center",
              transition: "transform 160ms ease-out",
            }}
            className="max-h-[82vh] max-w-full cursor-zoom-in rounded-lg object-contain shadow-2xl"
          />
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
