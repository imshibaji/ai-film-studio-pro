import React, { useState } from "react";
import { Check, ChevronDown, ChevronUp, Copy, Image as ImageIcon, Maximize2 } from "lucide-react";
import { cleanShotTitle } from "./imageGenHelpers";
import { ImageLightboxModal, LightboxImageItem } from "./ImageLightboxModal";
import { usePersistedState } from "../../hooks/usePersistedState";
import { ActiveProviderStrip } from "../common/ActiveProviderStrip";

export const ImageGenPreviewPane: React.FC<any> = ({
  assetCategory,
  activeProvider,
  activeShot,
  aspectRatio,
  assembledPrompt,
  audience,
  bn,
  copiedId,
  previewImageUrl,
  selectedCharacter,
  selectedLocation,
  selectedModelId,
  selectedProp,
  setCopiedId,
}) => {
  const [showAssembled, setShowAssembled] = usePersistedState<boolean>("afas_img_show_assembled_v1", true);
  const [lightboxItem, setLightboxItem] = useState<LightboxImageItem | null>(null);
  const [previewFailed, setPreviewFailed] = useState<boolean>(false);
  React.useEffect(() => { setPreviewFailed(false); }, [previewImageUrl]);

  const activeTitle =
    assetCategory === "character_sheet"
      ? selectedCharacter || (bn ? "ক্যারেক্টার সিলেক্ট করুন" : "Select a Character")
      : assetCategory === "background"
      ? selectedLocation || (bn ? "লোকেশন সিলেক্ট করুন" : "Select a Location")
      : assetCategory === "prop"
      ? selectedProp || (bn ? "প্রপ সিলেক্ট করুন" : "Select a Prop")
      : activeShot
      ? cleanShotTitle(activeShot)
      : audience.productName || "Image Studio";

  const openPreviewLightbox = () => {
    if (!previewImageUrl) return;
    setLightboxItem({
      imageUrl: previewImageUrl,
      title: activeTitle,
      positivePrompt: assembledPrompt,
      category: assetCategory,
      providerName: activeProvider?.name,
      modelName: selectedModelId || "default",
      aspectRatio,
    });
  };

  return (
    <>
      <div className="space-y-3 lg:col-span-6 lg:sticky lg:top-20 lg:self-start">
        {/* Studio Canvas Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-slate-100">{activeTitle}</p>
            <p className="truncate text-[10px] text-slate-400">
              {activeProvider?.name} · {selectedModelId || "default"} · {aspectRatio}
            </p>
          </div>
          {previewImageUrl && (
            <button
              type="button"
              onClick={openPreviewLightbox}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-teal-200 hover:bg-teal-500/25"
            >
              <Maximize2 className="h-3 w-3" />
              {bn ? "বড় করে দেখুন" : "Zoom"}
            </button>
          )}
        </div>

        <ActiveProviderStrip bn={bn} provider={activeProvider} />

        {/* Main Studio Canvas */}
        <div className="group relative flex min-h-[340px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 p-3">
          {previewImageUrl && !previewFailed ? (
            <>
              <img
                src={previewImageUrl}
                alt="Generated output"
                onError={() => setPreviewFailed(true)}
                onClick={openPreviewLightbox}
                className="max-h-[460px] w-full cursor-zoom-in rounded-xl object-contain transition group-hover:opacity-95"
              />
              <button
                type="button"
                onClick={openPreviewLightbox}
                className="absolute bottom-4 right-4 inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950/85 px-2.5 py-1 text-[10px] font-semibold text-slate-100 opacity-0 backdrop-blur transition group-hover:opacity-100"
              >
                <Maximize2 className="h-3 w-3 text-teal-300" />
                {bn ? "জুম ভিউ" : "Full View"}
              </button>
            </>
          ) : (
            <div className="space-y-2 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-slate-900">
                <ImageIcon className="h-6 w-6 text-teal-400" />
              </div>
              <p className="text-sm font-bold text-slate-200">{activeTitle}</p>
              <p className="text-[11px] text-slate-400">
                {bn
                  ? "জেনারেট হলে এই ক্যানভাসে বড় প্রিভিউ দেখাবে — ক্লিক করে জুম করতে পারবেন।"
                  : "Generated images appear here — click any image to zoom full-screen."}
              </p>
            </div>
          )}
        </div>

        {/* Collapsible Assembled Prompt Output */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center justify-between px-3.5 py-2">
            <button
              type="button"
              onClick={() => setShowAssembled((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-teal-300 hover:text-teal-200"
            >
              {showAssembled ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {bn ? "অ্যাসেম্বল্ড প্রম্পট আউটপুট" : "Assembled Prompt Output"}
            </button>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(assembledPrompt);
                setCopiedId("current");
                setTimeout(() => setCopiedId(null), 1500);
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] text-slate-200 hover:border-teal-500"
            >
              {copiedId === "current" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              Copy
            </button>
          </div>
          {showAssembled && (
            <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap border-t border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-300">
              {assembledPrompt}
            </pre>
          )}
        </div>
      </div>

      <ImageLightboxModal
        item={lightboxItem}
        bn={bn}
        onClose={() => setLightboxItem(null)}
      />
    </>
  );
};
