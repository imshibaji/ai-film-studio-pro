import React, { useRef, useState } from "react";
import { Camera, Film, Image as ImageIcon, ImagePlus, Loader2, Music, Scissors, FileText } from "lucide-react";
import { Language } from "../../types/studio";
import { isRasterPreviewableImage, ReferenceItem } from "../../types/references";
import { getLocalMediaUrl, isTauriRuntime } from "../../utils/tauri";

interface ReferencePreviewPaneProps {
  language: Language;
  item: ReferenceItem | null;
  extractingFrames: boolean;
  onExtractFrames: () => void;
  capturingSnapshot?: boolean;
  onCaptureSnapshot?: (timestampSec: number, fallbackDataUrl?: string) => void;
  onSaveFrameAsImage?: (framePathOrDataUrl: string, frameIndex: number) => void;
  onUpdateTextContent: (text: string) => void;
  extractingPdf?: boolean;
  onExtractPdfText?: () => void;
}

function resolveMediaSrc(pathOrUrl?: string): string {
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

export const ReferencePreviewPane: React.FC<ReferencePreviewPaneProps> = ({
  language,
  item,
  extractingFrames,
  onExtractFrames,
  capturingSnapshot = false,
  onCaptureSnapshot,
  onSaveFrameAsImage,
  onUpdateTextContent,
  extractingPdf = false,
  onExtractPdfText,
}) => {
  const bn = language === "bn";
  const [pdfViewMode, setPdfViewMode] = useState<"pdf" | "text">("pdf");
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const handleSnapshotClick = () => {
    if (!onCaptureSnapshot) return;
    const vid = videoRef.current;
    const ts = vid && Number.isFinite(vid.currentTime) ? vid.currentTime : 0;
    let fallbackDataUrl: string | undefined;
    if (!isTauriRuntime() && vid && vid.videoWidth > 0 && vid.videoHeight > 0) {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = vid.videoWidth;
        canvas.height = vid.videoHeight;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
          fallbackDataUrl = canvas.toDataURL("image/png");
        }
      } catch {
        // Ignore tainted canvas errors
      }
    }
    onCaptureSnapshot(ts, fallbackDataUrl);
  };

  if (!item) {
    return (
      <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-900/70 p-6 text-center">
        <ImageIcon className="mb-2 h-8 w-8 text-slate-500" />
        <p className="text-sm font-semibold text-slate-300">
          {bn ? "কোনো রেফারেন্স নির্বাচন করা হয়নি" : "No reference selected"}
        </p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          {bn
            ? "বাম প্যানেল থেকে একটি ইমেজ, ভিডিও, অডিও বা টেক্সট রেফারেন্স যোগ করুন বা নির্বাচন করুন।"
            : "Add or select an image, video, audio, or text reference from the library to preview and extract cues."}
        </p>
      </div>
    );
  }

  const mediaSrc = resolveMediaSrc(item.previewUrl || item.diskPath);

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-bold text-slate-100">{item.name}</h3>
          <p className="truncate font-mono text-[10px] text-slate-400">
            {item.relPath || item.diskPath || `${item.group} reference`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono text-slate-300">
          {item.meta?.width && item.meta?.height && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5">
              {item.meta.width}×{item.meta.height}
            </span>
          )}
          {item.meta?.durationSec ? (
            <span className="rounded bg-slate-800 px-1.5 py-0.5">
              {item.meta.durationSec.toFixed(1)}s
            </span>
          ) : null}
          {item.meta?.codec && (
            <span className="rounded bg-slate-800 px-1.5 py-0.5 uppercase">
              {item.meta.codec}
            </span>
          )}
        </div>
      </div>

      {/* Preview Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {item.group === "image" && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            {!isRasterPreviewableImage(item.name) ? (
              <div className="flex h-48 flex-col items-center justify-center gap-2 p-4 text-center">
                <ImageIcon className="h-8 w-8 text-teal-400" />
                <p className="text-xs font-semibold text-slate-200">
                  {bn
                    ? `${item.name} ফাইলটি নিরাপদে সংরক্ষিত হয়েছে।`
                    : `${item.name} is stored safely in 09_references/images/.`}
                </p>
                <p className="max-w-sm text-[11px] text-slate-400">
                  {bn
                    ? "PSD/AI/RAW/TIFF ফাইলের লাইভ থাম্বনেইল প্রিভিউ ব্রাউজারে সাপোর্ট করে না। ভিজ্যুয়াল প্রিভিউ চাইলে PNG বা JPG ভার্সন ব্যবহার করুন।"
                    : "Binary design formats (PSD/AI/EPS/TIFF/RAW) cannot be previewed directly inside WebView. Export a PNG or JPG for live thumbnail preview."}
                </p>
              </div>
            ) : mediaSrc ? (
              <img
                src={mediaSrc}
                alt={item.name}
                className="max-h-[420px] rounded-lg object-contain"
              />
            ) : (
              <div className="flex h-48 items-center justify-center text-xs text-slate-500">
                <ImageIcon className="mr-2 h-4 w-4" />
                {bn ? "ইমেজ প্রিভিউ উপলব্ধ নেই" : "Image preview unavailable"}
              </div>
            )}
          </div>
        )}

        {item.group === "video" && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-slate-800 bg-black">
              {mediaSrc ? (
                <video
                  ref={videoRef}
                  src={mediaSrc}
                  controls
                  crossOrigin="anonymous"
                  className="max-h-[340px] w-full object-contain"
                />
              ) : (
                <div className="flex h-48 items-center justify-center text-xs text-slate-400">
                  <Film className="mr-2 h-4 w-4" />
                  {bn ? "ভিডিও প্রিভিউ উপলব্ধ নেই" : "Video preview unavailable"}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/50 px-3 py-2">
              <div className="text-xs text-slate-300">
                {bn
                  ? "প্লেয়ারের বর্তমান ফ্রেমের Snapshot নিন অথবা FFmpeg দিয়ে কী-ফ্রেম বের করুন"
                  : "Capture exact Snapshot at player position or extract keyframes via FFmpeg"}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={capturingSnapshot || !mediaSrc}
                  onClick={handleSnapshotClick}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-50"
                >
                  {capturingSnapshot ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  {bn ? "স্ন্যাপশট" : "Snapshot"}
                </button>
                <button
                  type="button"
                  disabled={extractingFrames || !isTauriRuntime() || !item.diskPath}
                  onClick={onExtractFrames}
                  className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  {extractingFrames ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Scissors className="h-3.5 w-3.5" />
                  )}
                  {bn ? "কী-ফ্রেম এক্সট্রাক্ট" : "Extract Frames"}
                </button>
              </div>
            </div>

            {item.extractedFrames && item.extractedFrames.length > 0 && (
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  {bn ? "এক্সট্রাক্টেড কী-ফ্রেমসমূহ" : "Extracted Keyframes"} (
                  {item.extractedFrames.length})
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {item.extractedFrames.map((fp, idx) => (
                    <div
                      key={fp}
                      className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950"
                    >
                      <img
                        src={resolveMediaSrc(fp)}
                        alt={`Frame ${idx + 1}`}
                        className="h-24 w-full object-cover"
                      />
                      <div className="flex items-center justify-between gap-1 px-2 py-1">
                        <span className="text-[10px] font-mono text-slate-400">
                          Frame #{idx + 1}
                        </span>
                        {onSaveFrameAsImage && (
                          <button
                            type="button"
                            onClick={() => onSaveFrameAsImage(fp, idx)}
                            title={bn ? "এই স্ন্যাপশটটিকে Image রেফারেন্সে সেভ করুন" : "Save this snapshot to Images library for standalone image analysis"}
                            className="inline-flex items-center gap-1 rounded border border-teal-500/40 bg-teal-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-teal-200 hover:bg-teal-500/30"
                          >
                            <ImagePlus className="h-2.5 w-2.5" />
                            {bn ? "সেভ" : "Save"}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {item.group === "audio" && (
          <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-slate-800 bg-slate-950/50 p-6">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-300">
              <Music className="h-8 w-8" />
            </span>
            {mediaSrc ? (
              <audio src={mediaSrc} controls className="w-full max-w-md" />
            ) : (
              <p className="text-xs text-slate-500">
                {bn ? "অডিও প্রিভিউ উপলব্ধ নেই" : "Audio preview unavailable"}
              </p>
            )}
          </div>
        )}

        {item.group === "text" && item.name.toLowerCase().endsWith(".pdf") ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex overflow-hidden rounded-lg border border-slate-700 bg-slate-950/60 p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPdfViewMode("pdf")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    pdfViewMode === "pdf" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {bn ? "PDF প্রিভিউ" : "PDF Preview"}
                </button>
                <button
                  type="button"
                  onClick={() => setPdfViewMode("text")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    pdfViewMode === "text" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {bn ? "এক্সট্রাক্টেড টেক্সট" : "Extracted Text"}
                </button>
              </div>
              {onExtractPdfText && (
                <button
                  type="button"
                  disabled={extractingPdf || !isTauriRuntime() || !item.diskPath}
                  onClick={() => {
                    onExtractPdfText();
                    setPdfViewMode("text");
                  }}
                  className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-500 disabled:opacity-50"
                >
                  {extractingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileText className="h-3.5 w-3.5" />}
                  {extractingPdf
                    ? bn ? "এক্সট্রাক্ট হচ্ছে..." : "Extracting..."
                    : bn ? "PDF থেকে টেক্সট এক্সট্রাক্ট" : "Extract PDF Text"}
                </button>
              )}
            </div>

            {pdfViewMode === "pdf" ? (
              mediaSrc ? (
                <iframe
                  src={mediaSrc}
                  title={item.name}
                  className="h-[460px] w-full rounded-xl border border-slate-700 bg-white"
                />
              ) : (
                <div className="flex h-48 items-center justify-center rounded-xl border border-slate-800 bg-slate-950/50 text-xs text-slate-400">
                  {bn ? "PDF প্রিভিউ পাওয়া যায়নি।" : "PDF preview unavailable."}
                </div>
              )
            ) : (
              <textarea
                value={item.textContent || ""}
                onChange={(e) => onUpdateTextContent(e.target.value)}
                rows={16}
                placeholder={
                  bn
                    ? "এক্সট্রাক্টেড টেক্সট এখানে দেখা যাবে—প্রয়োজনে এডিট বা পেস্ট করুন (AI অ্যানালাইসিস এই টেক্সট ব্যবহার করবে)।"
                    : "Extracted PDF text will appear here — edit or paste as needed (used directly by AI Analyze)."
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-teal-500 focus:outline-none"
              />
            )}
          </div>
        ) : item.group === "text" && (
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <FileText className="h-3.5 w-3.5 text-teal-400" />
              {bn ? "টেক্সট রেফারেন্স কন্টেন্ট" : "Text Reference Content"}
            </div>
            <textarea
              value={item.textContent || ""}
              onChange={(e) => onUpdateTextContent(e.target.value)}
              rows={14}
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-3 font-mono text-xs leading-relaxed text-slate-100 focus:border-teal-500 focus:outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
};
