import React, { useEffect, useState } from "react";
import { FileText, Film, Image as ImageIcon, Music } from "lucide-react";
import {
  isRasterPreviewableImage,
  ReferenceGroup,
  ReferenceItem,
} from "../../types/references";
import { getLocalMediaUrl, isTauriRuntime } from "../../utils/tauri";

const GROUP_ICONS: Record<ReferenceGroup, React.ComponentType<{ className?: string }>> = {
  image: ImageIcon,
  audio: Music,
  video: Film,
  text: FileText,
};

export function resolveRefMediaSrc(pathOrUrl?: string): string {
  if (!pathOrUrl) return "";
  if (
    pathOrUrl.startsWith("blob:") ||
    pathOrUrl.startsWith("data:") ||
    pathOrUrl.startsWith("http://") ||
    pathOrUrl.startsWith("https://")
  ) {
    return pathOrUrl;
  }
  return isTauriRuntime() ? getLocalMediaUrl(pathOrUrl) : pathOrUrl;
}

interface ReferenceThumbnailProps {
  item: ReferenceItem;
  sizeClass?: string;
}

export const ReferenceThumbnail: React.FC<ReferenceThumbnailProps> = ({
  item,
  sizeClass = "h-11 w-11",
}) => {
  const [failed, setFailed] = useState(false);
  const Icon = GROUP_ICONS[item.group];

  const primaryImageSrc =
    item.group === "image" && isRasterPreviewableImage(item.name)
      ? resolveRefMediaSrc(item.previewUrl || item.diskPath)
      : item.group === "video" && item.extractedFrames && item.extractedFrames.length > 0
      ? resolveRefMediaSrc(item.extractedFrames[0])
      : "";

  const videoSrc =
    item.group === "video" && !primaryImageSrc
      ? resolveRefMediaSrc(item.previewUrl || item.diskPath)
      : "";

  useEffect(() => {
    setFailed(false);
  }, [primaryImageSrc, videoSrc]);

  if (!failed && primaryImageSrc) {
    return (
      <div
        className={`relative ${sizeClass} shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-slate-950`}
      >
        <img
          src={primaryImageSrc}
          alt={item.name}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
        {item.group === "video" && (
          <span className="absolute bottom-0.5 right-0.5 rounded bg-black/75 p-0.5 text-teal-300">
            <Film className="h-2.5 w-2.5" />
          </span>
        )}
      </div>
    );
  }

  if (!failed && videoSrc) {
    return (
      <div
        className={`relative ${sizeClass} shrink-0 overflow-hidden rounded-lg border border-slate-700/80 bg-black`}
      >
        <video
          src={`${videoSrc}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
        <span className="absolute bottom-0.5 right-0.5 rounded bg-black/75 p-0.5 text-teal-300">
          <Film className="h-2.5 w-2.5" />
        </span>
      </div>
    );
  }

  return (
    <span
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-slate-800/90 text-teal-300`}
    >
      <Icon className="h-4 w-4" />
    </span>
  );
};
