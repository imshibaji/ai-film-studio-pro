import React, { useState } from "react";
import { Trash2, FolderOpen, Lock, Maximize2 } from "lucide-react";
import { ImageLightboxModal, LightboxImageItem } from "./ImageLightboxModal";
import { deleteDiskPath, isTauriRuntime, ProjectTreeNode } from "../../utils/tauri";
import { WorkspaceDeleteModal } from "../workspace/WorkspaceDeleteModal";

export const ImageGenLibrarySection: React.FC<any> = ({
  activeProjectPath,
  assets,
  bn,
  copiedId,
  folderFilter,
  folderOptions,
  onChangeAssets,
  onLockBaseFace,
  setCopiedId,
  setFolderFilter,
  visibleAssets,
}) => {
  const [pendingAsset, setPendingAsset] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<LightboxImageItem | null>(null);

  const buildDeleteTargets = (asset: any): string[] => {
    const targets = new Set<string>();
    const root = typeof activeProjectPath === "string" ? activeProjectPath.replace(/[\\/]+$/, "") : "";
    const sep = root.includes("\\") ? "\\" : "/";
    const join = (rel: string) => `${root}${sep}${rel.replace(/^[\\/]+/, "").replace(/\//g, sep)}`;

    if (typeof asset.imageFilePath === "string" && asset.imageFilePath.trim()) {
      targets.add(asset.imageFilePath.trim());
    }
    if (root && typeof asset.mediaRelativePath === "string" && asset.mediaRelativePath.trim()) {
      targets.add(join(asset.mediaRelativePath));
    }
    if (root && typeof asset.folderPath === "string" && typeof asset.savedFileName === "string" && asset.savedFileName.trim()) {
      const folder = asset.folderPath.replace(/\/+$/, "");
      const promptName = asset.savedFileName.trim();
      targets.add(join(`${folder}/${promptName}`));
      const base = promptName.replace(/\.prompt\.txt$/i, "").replace(/\.[a-z0-9]{2,5}$/i, "");
      if (base) {
        [".png", ".jpg", ".jpeg", ".webp", ".gif"].forEach((ext) => targets.add(join(`${folder}/${base}${ext}`)));
      }
    }
    return Array.from(targets);
  };

  const handleConfirmDelete = async () => {
    if (!pendingAsset) return;
    setDeleting(true);
    try {
      if (isTauriRuntime() && activeProjectPath?.trim()) {
        const targets = buildDeleteTargets(pendingAsset);
        for (const target of targets) {
          try {
            await deleteDiskPath(target);
          } catch {
            // Companion file may not exist (e.g. prompt-only asset or different extension)
          }
        }
      }
      onChangeAssets(assets.filter((a: any) => a.id !== pendingAsset.id));
    } finally {
      setDeleting(false);
      setPendingAsset(null);
    }
  };

  const pendingNode: ProjectTreeNode | null = pendingAsset
    ? (() => {
        const relPath = `${(pendingAsset.folderPath || "03_images/").replace(/\/+$/, "")}/${pendingAsset.savedFileName || pendingAsset.id}`;
        return {
          name: pendingAsset.savedFileName
            ? `${pendingAsset.savedFileName.replace(/\.prompt\.txt$/i, "")} (+ image & .prompt.txt)`
            : String(pendingAsset.headline || pendingAsset.id),
          path: relPath,
          rel_path: relPath,
          is_dir: false,
          size_bytes: 0,
          ext: "png",
          children: [],
        };
      })()
    : null;

  return (
    <>
      {/* Saved Design & Frame Library */}
      <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-teal-400" />
            <h2 className="text-sm font-bold text-slate-100">
              {bn ? `সেভ করা ডিজাইন ও ফ্রেম (${assets.length})` : `Saved Designs & Frames (${assets.length})`}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setFolderFilter("all")}
              className={`rounded-md border px-2 py-0.5 text-[10.5px] font-semibold ${
                folderFilter === "all"
                  ? "border-teal-500 bg-teal-500/20 text-teal-200"
                  : "border-slate-700 bg-slate-950 text-slate-400"
              }`}
            >
              All ({assets.length})
            </button>
            {folderOptions.map((fp: any) => (
              <button
                key={fp}
                type="button"
                onClick={() => setFolderFilter(fp)}
                className={`rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                  folderFilter === fp
                    ? "border-teal-500 bg-teal-500/20 text-teal-200"
                    : "border-slate-700 bg-slate-950 text-slate-400"
                }`}
              >
                {fp.replace("03_images/", "").replace(/\/$/, "")}
              </button>
            ))}
          </div>
        </div>

        {visibleAssets.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            {bn
              ? "এখনো কোনো ডিজাইন বা কীফ্রেম সেভ হয়নি। উপরে ক্যারেক্টার, ব্যাকগ্রাউন্ড, প্রপ বা শট বেছে জেনারেট করুন।"
              : "No designs saved yet. Pick a Character, Background, Prop, or Shot Keyframe above."}
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visibleAssets.map((asset: any) => {
              const isLookAsset = typeof asset.folderPath === "string" && asset.folderPath.includes("/looks/");
              const canLockFace = asset.assetCategory === "character_sheet" && Boolean(asset.imageUrl) && typeof onLockBaseFace === "function";
              return (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/80 p-3"
                >
                  {asset.imageUrl && (
                    <div
                      className="group relative cursor-zoom-in overflow-hidden rounded-lg border border-slate-800/80"
                      onClick={() =>
                        setLightboxItem({
                          imageUrl: asset.imageUrl,
                          title: asset.headline || asset.savedFileName || "Generated Image",
                          positivePrompt: asset.visualPrompt || asset.prompt || "",
                          negativePrompt: asset.negativePrompt || "",
                          category: asset.assetCategory,
                          folderPath: asset.folderPath,
                          savedFileName: asset.savedFileName,
                          providerName: asset.providerName,
                          modelName: asset.modelName || asset.model,
                          aspectRatio: asset.aspectRatio,
                          resolution: asset.resolution || asset.size,
                          steps: asset.steps,
                          cfgScale: asset.cfgScale,
                          seed: asset.seed,
                          rawAsset: asset,
                        })
                      }
                    >
                      <img
                        src={asset.imageUrl}
                        alt={asset.headline}
                        className="h-36 w-full object-cover transition duration-200 group-hover:scale-105"
                      />
                      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-slate-950/85 px-1.5 py-0.5 text-[9.5px] font-semibold text-teal-200 opacity-0 backdrop-blur transition group-hover:opacity-100">
                        <Maximize2 className="h-2.5 w-2.5" />
                        {bn ? "জুম" : "Zoom"}
                      </span>
                    </div>
                  )}
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <p className="truncate font-mono text-[10px] text-teal-300">
                        {(asset.folderPath || "03_images/").replace("03_images/", "")}
                      </p>
                      {isLookAsset && (
                        <span className="shrink-0 rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-fuchsia-200">
                          Look
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-bold text-slate-100">{asset.headline}</p>
                    <p className="mt-1 line-clamp-3 font-mono text-[10px] text-slate-400">
                      {asset.visualPrompt}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-slate-800 pt-2">
                    <span className="text-[10px] text-slate-500">
                      {asset.providerName || ""} · {asset.aspectRatio}
                    </span>
                    <div className="flex items-center gap-1">
                      {canLockFace && (
                        <button
                          type="button"
                          onClick={() => onLockBaseFace(asset)}
                          className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                          title={bn ? "এই ছবিটিকে ক্যারেক্টারের Base Face হিসেবে লক করুন" : "Lock this image as Character Base Face"}
                        >
                          <Lock className="h-2.5 w-2.5" />
                          {bn ? "Lock Face" : "Lock Face"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(asset.visualPrompt);
                          setCopiedId(asset.id);
                          setTimeout(() => setCopiedId(null), 1500);
                        }}
                        className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-white/10"
                      >
                        {copiedId === asset.id ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingAsset(asset)}
                        className="rounded border border-rose-500/30 p-0.5 text-rose-400 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <ImageLightboxModal
        item={lightboxItem}
        bn={bn}
        onClose={() => setLightboxItem(null)}
        onLockBaseFace={onLockBaseFace}
      />

      <WorkspaceDeleteModal
        node={pendingNode}
        language={bn ? "bn" : "en"}
        deleting={deleting}
        onCancel={() => { if (!deleting) setPendingAsset(null); }}
        onConfirm={() => { void handleConfirmDelete(); }}
      />
    </>
  );
};
