import { Image as ImageIcon } from "lucide-react";
import React from "react";
import { Upload, Link2 } from "lucide-react";

export const VideoStudioRefFrames: React.FC<any> = ({
  keyframeAssets = [],
  aspectRatio,
  bn,
  chainedFromClipId,
  customStartFrameLabel,
  customStartFrameUrl,
  displayedRefAssets,
  handleStartImageUpload,
  matchingSceneAssets,
  resolvedStartFrame,
  selectedRefAssetId,
  setChainedFromClipId,
  setCustomStartFrameLabel,
  setCustomStartFrameUrl,
  setSelectedRefAssetId,
  setShowAllLibraryRefs,
  setUseLastFrameContinuity,
  showAllLibraryRefs,
  startUploadRef,
  useLastFrameContinuity,
}) => {
  return (
    <>
      {/* Step 2: Scene Reference Images + Auto End-Frame Continuity */}
      <div className="rounded-2xl border border-teal-500/25 bg-slate-900/70 p-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-300">
              <ImageIcon className="h-3.5 w-3.5" />
              {bn
                ? `শট রেফারেন্স ইমেজ ও কন্টিনিউটি (${matchingSceneAssets.length} ম্যাচ)`
                : `Shot Reference Images & Continuity (${matchingSceneAssets.length} matched)`}
            </span>
            {keyframeAssets.length > matchingSceneAssets.length && (
              <button
                type="button"
                onClick={() => setShowAllLibraryRefs((v: any) => !v)}
                className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] font-medium text-slate-300 hover:border-teal-500/50 hover:text-teal-200"
              >
                {showAllLibraryRefs
                  ? bn
                    ? "শুধু এই শটের ইমেজ"
                    : "Show Shot Only"
                  : bn
                    ? `সব লাইব্রেরি ইমেজ (${keyframeAssets.length})`
                    : `Show All Library (${keyframeAssets.length})`}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={useLastFrameContinuity}
                onChange={(e) => setUseLastFrameContinuity(e.target.checked)}
                className="h-3.5 w-3.5 rounded accent-teal-500"
              />
              {bn
                ? "অটো এন্ড-ফ্রেম কন্টিনিউটি (পরের জেনারেশনে অটো-লিংক)"
                : "Auto End-Frame Continuity (auto-chain next clip)"}
            </label>

            <input
              ref={startUploadRef}
              type="file"
              accept="image/*"
              onChange={handleStartImageUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => startUploadRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-teal-500/60 hover:text-teal-200"
            >
              <Upload className="h-3 w-3" />
              {bn ? "বাইরের Start Image আপলোড" : "Upload Start Image"}
            </button>
          </div>
        </div>

        {/* Active Chained Continuity Banner */}
        {chainedFromClipId && (
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-200">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Link2 className="h-3.5 w-3.5" />
              {bn
                ? `কন্টিনিউটি সক্রিয়: ${customStartFrameLabel || "আগের ক্লিপের এন্ড ফ্রেম"} অটো-সিলেক্ট আছে`
                : `Continuity Active: ${customStartFrameLabel || "Previous clip end frame"} auto-selected`}
            </span>
            <button
              type="button"
              onClick={() => {
                setChainedFromClipId("");
                setCustomStartFrameUrl("");
                setCustomStartFrameLabel("");
              }}
              className="rounded px-2 py-0.5 text-[10.5px] font-semibold text-amber-100 underline hover:text-white"
            >
              {bn ? "ক্লিয়ার" : "Clear"}
            </button>
          </div>
        )}

        {/* Reference Thumbnails Strip */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedRefAssetId("");
              setCustomStartFrameUrl("");
              setCustomStartFrameLabel("");
              setChainedFromClipId("");
            }}
            className={`rounded-xl border px-3 py-2 text-[11px] font-semibold transition ${
              !resolvedStartFrame
                ? "border-teal-500 bg-teal-500/15 text-teal-200"
                : "border-slate-700 bg-slate-950 text-slate-400 hover:border-slate-500"
            }`}
          >
            {bn ? "টেক্সট-টু-ভিডিও (কোনো রেফারেন্স নেই)" : "Text-to-Video (No Ref)"}
          </button>

          {displayedRefAssets.map((asset: any) => {
            const isSelected = !customStartFrameUrl && selectedRefAssetId === asset.id;
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => {
                  setSelectedRefAssetId(asset.id);
                  setCustomStartFrameUrl("");
                  setCustomStartFrameLabel("");
                  setChainedFromClipId("");
                }}
                className={`flex items-center gap-2 rounded-xl border p-1.5 pr-2.5 text-left transition ${
                  isSelected
                    ? "border-teal-500 bg-teal-500/15 text-teal-100"
                    : "border-slate-700 bg-slate-950 text-slate-300 hover:border-teal-500/50"
                }`}
              >
                {asset.imageUrl ? (
                  <img
                    src={asset.imageUrl}
                    alt={asset.headline}
                    className="h-9 w-12 rounded-md object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-12 items-center justify-center rounded-md bg-slate-800 text-[9px] font-mono text-slate-400">
                    {asset.aspectRatio}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="max-w-[140px] truncate text-[11px] font-semibold">
                    {asset.headline}
                  </div>
                  <div className="font-mono text-[9.5px] text-slate-400">
                    {asset.shotNumber ? `Sh${asset.shotNumber}` : ""}
                    {asset.sceneNumber ? `·Sc${asset.sceneNumber}` : ""}{" "}
                    {asset.assetCategory ? asset.assetCategory.replace("_", " ") : "keyframe"}
                  </div>
                </div>
              </button>
            );
          })}

          {customStartFrameUrl && !chainedFromClipId && (
            <div className="flex items-center gap-2 rounded-xl border border-teal-500 bg-teal-500/15 p-1.5 pr-2.5 text-teal-100">
              <img
                src={customStartFrameUrl}
                alt={customStartFrameLabel}
                className="h-9 w-12 rounded-md object-cover"
              />
              <div className="min-w-0">
                <div className="max-w-[130px] truncate text-[11px] font-semibold">
                  {customStartFrameLabel}
                </div>
                <div className="text-[9.5px] text-teal-300">
                  {bn ? "আপলোডকৃত ফ্রেম" : "Uploaded Start"}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

    </>
  );
};
