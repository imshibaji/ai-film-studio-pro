import React, { useRef, useState } from "react";
import { Download, FolderOpen, Printer, X, CheckCircle2 } from "lucide-react";
import { isTauriRuntime, openProjectFolder } from "../../utils/tauri";

interface BookPrintPreviewModalProps {
  open: boolean;
  onClose: () => void;
  bn: boolean;
  title: string;
  html: string;
  savedDiskPath?: string | null;
}

export const BookPrintPreviewModal: React.FC<BookPrintPreviewModalProps> = ({
  open,
  onClose,
  bn,
  title,
  html,
  savedDiskPath,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [note, setNote] = useState<string>("");

  if (!open) return null;

  const handlePrintIframe = () => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.focus();
        win.print();
        setNote(
          bn
            ? "প্রিন্ট ডায়ালগ না খুললে ডানপাশের 'Download HTML' করে ব্রাউজারে Cmd+P → Save as PDF করুন।"
            : "If your desktop WebView suppresses the print dialog, click 'Download HTML' and press Cmd+P → Save as PDF in Safari/Chrome."
        );
      }
    } catch {
      setNote(bn ? "Download HTML ব্যবহার করে ব্রাউজার থেকে PDF সেভ করুন।" : "Use Download HTML to save as PDF from your browser.");
    }
  };

  const handleDownloadHtml = () => {
    const slug = (title || "book").toLowerCase().replace(/[^a-z0-9_-]+/g, "_").slice(0, 48) || "book";
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}_printable.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setNote(bn ? "প্রিন্টেবল HTML ডাউনলোড হয়েছে — ব্রাউজারে খুলে Save as PDF করুন।" : "Downloaded printable HTML — open in any browser and Save as PDF.");
  };

  const handleOpenFolder = () => {
    if (!savedDiskPath) return;
    const parent = savedDiskPath.replace(/[/\\][^/\\]+$/, "");
    void openProjectFolder(parent);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-100">
              {bn ? "বই প্রিন্ট / PDF প্রিভিউ" : "Book Print / PDF Preview"} — {title}
            </h3>
            {savedDiskPath && (
              <p className="mt-0.5 flex items-center gap-1 truncate font-mono text-[10px] text-emerald-400">
                <CheckCircle2 className="h-3 w-3 shrink-0" />
                {savedDiskPath}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrintIframe}
              className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-500"
            >
              <Printer className="h-3.5 w-3.5" />
              {bn ? "প্রিন্ট / PDF সেভ" : "Print / Save PDF"}
            </button>
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-teal-500"
            >
              <Download className="h-3.5 w-3.5" />
              {bn ? "Download HTML" : "Download HTML"}
            </button>
            {isTauriRuntime() && savedDiskPath && (
              <button
                type="button"
                onClick={handleOpenFolder}
                className="flex items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-teal-500"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                {bn ? "ফোল্ডার" : "Folder"}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {note && (
          <div className="border-b border-slate-800 bg-teal-500/10 px-4 py-1.5 text-[11px] text-teal-200">
            {note}
          </div>
        )}

        {/* Live Printable Book Preview */}
        <iframe
          ref={iframeRef}
          title="Printable Book Preview"
          srcDoc={html}
          className="h-full w-full flex-1 bg-white"
        />
      </div>
    </div>
  );
};
