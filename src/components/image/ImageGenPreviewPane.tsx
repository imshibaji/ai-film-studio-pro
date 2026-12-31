import { cleanShotTitle } from "./imageGenHelpers";
import { Image as ImageIcon } from "lucide-react";
import React from "react";
import { Copy, Check } from "lucide-react";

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
  return (
    <>
        {/* Right Preview + Assembled Output */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex min-h-[260px] flex-col items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950 p-4">
            {previewImageUrl ? (
              <img
                src={previewImageUrl}
                alt="Generated output"
                className="max-h-[360px] w-full rounded-lg object-contain"
              />
            ) : (
              <div className="space-y-2 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-slate-800 bg-slate-900">
                  <ImageIcon className="h-6 w-6 text-teal-400" />
                </div>
                <p className="text-sm font-bold text-slate-200">
                  {assetCategory === "character_sheet"
                    ? selectedCharacter || (bn ? "ক্যারেক্টার সিলেক্ট করুন" : "Select a Character")
                    : assetCategory === "background"
                    ? selectedLocation || (bn ? "লোকেশন সিলেক্ট করুন" : "Select a Location")
                    : assetCategory === "prop"
                    ? selectedProp || (bn ? "প্রপ সিলেক্ট করুন" : "Select a Prop")
                    : activeShot
                    ? cleanShotTitle(activeShot)
                    : audience.productName || "ImageGenStudio"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {activeProvider?.name} · {selectedModelId || "default"} · {aspectRatio}
                </p>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-teal-300">
                {bn ? "অ্যাসেম্বল্ড প্রম্পট আউটপুট" : "Assembled Prompt Output"}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(assembledPrompt);
                  setCopiedId("current");
                  setTimeout(() => setCopiedId(null), 1500);
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] text-slate-200"
              >
                {copiedId === "current" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copy
              </button>
            </div>
            <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
              {assembledPrompt}
            </pre>
          </div>
        </div>
    </>
  );
};
