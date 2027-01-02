import React, { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Maximize2 } from "lucide-react";
import { loadLocalAssetDataUrl, resolveExactAssetDiskPath } from "../../utils/mediaStore";
import { getLocalMediaUrl, isTauriRuntime } from "../../utils/tauri";

interface SavedFrameThumbProps {
  asset: {
    id?: string;
    imageUrl?: string;
    imageFilePath?: string;
    mediaRelativePath?: string;
    headline?: string;
    savedFileName?: string;
  };
  activeProjectPath?: string | null;
  bn?: boolean;
  onZoom?: (resolvedUrl: string) => void;
}

/**
 * Renders the EXACT image belonging to a single saved designer frame.
 * - Never substitutes or searches for unrelated images in the folder.
 * - Falls back to reading the exact local file via `readMediaAsDataUrl` if `asset://` fails.
 * - Renders a clean blank placeholder frame when no image is saved or found.
 */
export const SavedFrameThumb: React.FC<SavedFrameThumbProps> = ({
  asset,
  activeProjectPath,
  bn,
  onZoom,
}) => {
  const exactDiskPath = resolveExactAssetDiskPath(activeProjectPath, asset);
  const initialSrc =
    asset.imageUrl?.trim() ||
    (exactDiskPath && isTauriRuntime() ? getLocalMediaUrl(exactDiskPath) : "") ||
    "";

  const [displaySrc, setDisplaySrc] = useState<string>(initialSrc);
  const [failed, setFailed] = useState<boolean>(!initialSrc);
  const triedLocalReadRef = useRef<boolean>(false);

  useEffect(() => {
    triedLocalReadRef.current = false;
    const next =
      asset.imageUrl?.trim() ||
      (exactDiskPath && isTauriRuntime() ? getLocalMediaUrl(exactDiskPath) : "") ||
      "";
    setDisplaySrc(next);
    setFailed(!next);
  }, [asset.id, asset.imageUrl, exactDiskPath]);

  useEffect(() => {
    // If no displaySrc was derived (e.g. missing imageUrl) but we have an exact local file path,
    // attempt a single direct local disk read.
    if (!displaySrc && exactDiskPath && !triedLocalReadRef.current && isTauriRuntime()) {
      triedLocalReadRef.current = true;
      let cancelled = false;
      void loadLocalAssetDataUrl(activeProjectPath, asset).then((dataUrl) => {
        if (cancelled) return;
        if (dataUrl) {
          setDisplaySrc(dataUrl);
          setFailed(false);
        } else {
          setFailed(true);
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [displaySrc, exactDiskPath, activeProjectPath, asset]);

  const handleImgError = () => {
    if (!triedLocalReadRef.current && exactDiskPath && isTauriRuntime()) {
      triedLocalReadRef.current = true;
      void loadLocalAssetDataUrl(activeProjectPath, asset).then((dataUrl) => {
        if (dataUrl) {
          setDisplaySrc(dataUrl);
          setFailed(false);
        } else {
          setFailed(true);
        }
      });
      return;
    }
    setFailed(true);
  };

  if (failed || !displaySrc) {
    return (
      <div className="flex h-36 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-700/80 bg-slate-900/50 text-slate-500">
        <ImageIcon className="h-5 w-5 opacity-55" />
        <span className="text-[10px] font-medium">
          {bn ? "ইমেজ সেভ নেই (ব্ল্যাঙ্ক ফ্রেম)" : "No saved image"}
        </span>
      </div>
    );
  }

  return (
    <div
      className="group relative cursor-zoom-in overflow-hidden rounded-lg border border-slate-800/80 bg-slate-900/40"
      onClick={() => onZoom?.(displaySrc)}
    >
      <img
        src={displaySrc}
        alt={asset.headline || asset.savedFileName || "Saved frame"}
        onError={handleImgError}
        className="h-36 w-full object-cover transition duration-200 group-hover:scale-105"
      />
      <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded bg-slate-950/85 px-1.5 py-0.5 text-[9.5px] font-semibold text-teal-200 opacity-0 backdrop-blur transition group-hover:opacity-100">
        <Maximize2 className="h-2.5 w-2.5" />
        {bn ? "জুম" : "Zoom"}
      </span>
    </div>
  );
};
