import { Image as ImageIcon } from "lucide-react";
import React from "react";
import { Plus, Trash2, FolderOpen, Type, Upload, Wand2, GripVertical } from "lucide-react";
import { EFFECT_LIBRARY_PRESETS, formatFileSize } from "./editorHelpers";

export const EditorMediaEffectsPane: React.FC<any> = ({
  addAssetToTrack,
  allRealLibraryAssets,
  attachEffectToClip,
  createRealTitlePreset,
  effectCatFilter,
  fileInputRef,
  handleLibraryDragStart,
  height,
  ingestFiles,
  isLibraryDragOver,
  language,
  leftLibTab,
  removeMediaAsset,
  selectedClip,
  setEffectCatFilter,
  setIsLibraryDragOver,
  setLeftLibTab,
}) => {
  return (
    <>
        {/* REAL Media Library */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsLibraryDragOver(true);
          }}
          onDragLeave={() => setIsLibraryDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsLibraryDragOver(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              ingestFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-col rounded-2xl border p-4 transition xl:col-span-3 ${
            isLibraryDragOver
              ? "border-teal-400 bg-teal-500/10"
              : "border-slate-800 bg-slate-900/60"
          }`}
        >
          <div className="mb-2.5 space-y-2">
            {/* Clean 2-Option Switcher: ONLY Media & Effects */}
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
              <button
                type="button"
                onClick={() => setLeftLibTab("media")}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 font-bold transition ${
                  leftLibTab === "media"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {language === "bn" ? "মিডিয়া" : "Media"}
              </button>
              <button
                type="button"
                onClick={() => setLeftLibTab("effects")}
                className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 font-bold transition ${
                  leftLibTab === "effects"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                <Wand2 className="h-3.5 w-3.5" />
                {language === "bn" ? "এফেক্টস" : "Effects"}
              </button>
            </div>

            {/* Sub-actions scoped inside Media tab ONLY */}
            {leftLibTab === "media" && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={createRealTitlePreset}
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[11px] font-semibold text-pink-300 hover:border-pink-400"
                  title="Create Title Overlay"
                >
                  <Type className="h-3 w-3" />
                  + Title
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-teal-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-teal-400"
                >
                  <Upload className="h-3 w-3" />
                  Import
                </button>
              </div>
            )}

            {/* Category filter scoped inside Effects tab ONLY */}
            {leftLibTab === "effects" && (
              <div className="grid grid-cols-4 gap-1 text-[10px]">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "transition", label: "Trans" },
                    { id: "vfx", label: "VFX" },
                    { id: "audio", label: "Audio" },
                  ] as const
                ).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setEffectCatFilter(cat.id)}
                    className={`rounded-md border py-1 font-semibold transition ${
                      effectCatFilter === cat.id
                        ? "border-amber-400 bg-amber-400/20 text-amber-200"
                        : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="video/*,audio/*,image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) ingestFiles(e.target.files);
              e.target.value = "";
            }}
          />

          {leftLibTab === "effects" ? (
            <div className="max-h-[290px] space-y-1.5 overflow-y-auto pr-1">
              <p className="mb-1 text-[10px] text-slate-400">
                {language === "bn"
                  ? "ইফেক্ট ড্র্যাগ করে টাইমলাইন ক্লিপে ছাড়ুন বা + ক্লিক করুন।"
                  : "Drag any effect onto a timeline clip or click + to apply."}
              </p>
              {EFFECT_LIBRARY_PRESETS.filter((ef) => effectCatFilter === "all" || ef.category === effectCatFilter).map((ef) => (
                <div
                  key={ef.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("text/effect-preset-id", ef.id);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  className={`flex cursor-grab items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition active:cursor-grabbing ${ef.color}`}
                >
                  <div className="min-w-0 truncate">
                    <span className="mr-1.5 font-mono text-[9px] uppercase opacity-75">
                      {ef.category}
                    </span>
                    {ef.name}
                  </div>
                  <button
                    type="button"
                    disabled={!selectedClip}
                    onClick={() => selectedClip && attachEffectToClip(selectedClip.id, ef.id)}
                    className="shrink-0 rounded bg-slate-950/60 p-0.5 hover:bg-slate-950 disabled:opacity-35"
                    title="Apply to selected clip"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : allRealLibraryAssets.length === 0 ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[210px] flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-700 bg-slate-950/60 p-5 text-center transition hover:border-teal-500/70"
            >
              <Upload className="mb-2 h-7 w-7 text-teal-400" />
              <p className="text-xs font-semibold text-slate-200">
                {language === "bn"
                  ? "এখনো কোনো মিডিয়া ইমপোর্ট করা হয়নি"
                  : "No real media loaded yet"}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {language === "bn"
                  ? "ভিডিও, অডিও বা ছবি এখানে ড্র্যাগ করুন অথবা ক্লিক করে ইমপোর্ট করুন"
                  : "Drag & drop video, audio, or image files here, or click to import"}
              </p>
            </button>
          ) : (
            <div className="max-h-[280px] space-y-2 overflow-y-auto pr-1">
              {allRealLibraryAssets.map((asset: any) => (
                <div
                  key={asset.id}
                  draggable
                  onDragStart={(e) => handleLibraryDragStart(e, asset)}
                  className="group flex cursor-grab items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2.5 transition hover:border-teal-500/60 active:cursor-grabbing"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <GripVertical className="h-3.5 w-3.5 shrink-0 text-slate-600 group-hover:text-teal-400" />
                    {/* Thumbnail Preview */}
                    <div className="relative flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-700 bg-slate-900">
                      {asset.kind === "image" && asset.mediaUrl ? (
                        <img
                          src={asset.mediaUrl}
                          alt={asset.name}
                          className="h-full w-full object-cover"
                        />
                      ) : asset.kind === "video" && asset.mediaUrl ? (
                        <video
                          src={asset.mediaUrl}
                          muted
                          preload="metadata"
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : asset.kind === "audio" ? (
                        <div className="flex h-full w-full items-center justify-center gap-0.5 bg-emerald-950/60 px-1">
                          {[35, 70, 50, 90, 60, 40, 80, 45].map((h, i) => (
                            <span
                              key={i}
                              style={{ height: `${h}%` }}
                              className="w-1 rounded-full bg-emerald-400/90"
                            />
                          ))}
                        </div>
                      ) : asset.kind === "text" ? (
                        <span className="text-sm font-black text-pink-400">T</span>
                      ) : (
                        <ImageIcon className="h-4 w-4 text-slate-500" />
                      )}
                      <span className="absolute bottom-0 right-0 rounded-tl bg-slate-950/85 px-1 font-mono text-[8px] font-bold text-slate-200">
                        {asset.durationSec}s
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-slate-200">
                        {asset.name}
                      </p>
                      <p className="mt-0.5 text-[9.5px] text-slate-500">
                        {asset.kind.toUpperCase()}
                        {asset.sizeBytes ? ` · ${formatFileSize(asset.sizeBytes)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addAssetToTrack(asset, asset.tag)}
                      className="rounded-md bg-slate-800 p-1 text-teal-300 hover:bg-teal-500 hover:text-slate-950"
                      title={`Add to ${asset.tag}`}
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                    {!asset.id.startsWith("ad-asset-") && (
                      <button
                        type="button"
                        onClick={() => void removeMediaAsset(asset.id)}
                        className="rounded-md p-1 text-slate-600 hover:text-rose-400"
                        title="Remove from library"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
    </>
  );
};
