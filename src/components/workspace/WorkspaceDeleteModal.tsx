import React, { useEffect } from "react";
import { AlertTriangle, Trash2, X } from "lucide-react";
import { ProjectTreeNode } from "../../utils/tauri";

interface Props {
  node: ProjectTreeNode | null;
  language: "en" | "bn";
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const WorkspaceDeleteModal: React.FC<Props> = ({
  node,
  language,
  deleting,
  onCancel,
  onConfirm,
}) => {
  const bn = language === "bn";

  useEffect(() => {
    if (!node) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [node, deleting, onCancel]);

  if (!node) return null;

  const isLight =
    typeof document !== "undefined" &&
    document.documentElement.classList.contains("light");

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
      style={{
        backgroundColor: isLight
          ? "rgba(15, 23, 42, 0.45)"
          : "rgba(2, 6, 23, 0.72)",
        backdropFilter: "blur(4px)",
      }}
      onClick={() => !deleting && onCancel()}
    >
      <div
        className="w-full max-w-md rounded-2xl p-5 shadow-2xl"
        style={{
          backgroundColor: isLight ? "#ffffff" : "#0f172a",
          border: isLight ? "1px solid #e2e8f0" : "1px solid rgba(244, 63, 94, 0.35)",
          boxShadow: isLight
            ? "0 20px 50px rgba(15, 23, 42, 0.22)"
            : "0 24px 60px rgba(0, 0, 0, 0.55)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: isLight ? "#ffe4e6" : "rgba(244, 63, 94, 0.16)",
                border: isLight
                  ? "1px solid #fda4af"
                  : "1px solid rgba(244, 63, 94, 0.4)",
                color: isLight ? "#be123c" : "#fda4af",
              }}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3
                className="text-sm font-bold leading-snug"
                style={{ color: isLight ? "#0f172a" : "#f8fafc" }}
              >
                {node.is_dir
                  ? bn
                    ? "ফোল্ডার ডিলিট নিশ্চিত করুন"
                    : "Confirm Folder Delete"
                  : bn
                  ? "ফাইল ডিলিট নিশ্চিত করুন"
                  : "Confirm File Delete"}
              </h3>
              <p
                className="mt-0.5 text-xs"
                style={{ color: isLight ? "#475569" : "#94a3b8" }}
              >
                {bn
                  ? "এটি ডিস্ক থেকে স্থায়ীভাবে মুছে যাবে।"
                  : "This will permanently remove it from disk."}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            aria-label="Close"
            className="rounded-lg p-1.5 transition-colors disabled:opacity-50"
            style={{
              color: isLight ? "#64748b" : "#94a3b8",
              backgroundColor: "transparent",
            }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="mt-4 rounded-xl px-3.5 py-2.5 text-xs"
          style={{
            backgroundColor: isLight ? "#f8fafc" : "#020617",
            border: isLight ? "1px solid #cbd5e1" : "1px solid #1e293b",
          }}
        >
          <div
            className="font-semibold break-all"
            style={{ color: isLight ? "#9f1239" : "#fecdd3" }}
          >
            {node.name}
          </div>
          <div
            className="mt-1 font-mono text-[11px] break-all"
            style={{ color: isLight ? "#475569" : "#94a3b8" }}
          >
            {node.rel_path}
          </div>
          {node.is_dir && (
            <div
              className="mt-2 text-[11px] font-medium"
              style={{ color: isLight ? "#b45309" : "#fcd34d" }}
            >
              {bn
                ? "সতর্কতা: ফোল্ডারের ভেতরের সব ফাইল ও সাব-ফোল্ডারও মুছে যাবে।"
                : "Warning: all files and subfolders inside will also be deleted."}
            </div>
          )}
        </div>

        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
            style={{
              backgroundColor: isLight ? "#f1f5f9" : "#1e293b",
              border: isLight ? "1px solid #cbd5e1" : "1px solid #334155",
              color: isLight ? "#1e293b" : "#e2e8f0",
            }}
          >
            {bn ? "বাতিল" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60"
            style={{
              backgroundColor: "#e11d48",
              border: "1px solid #be123c",
              color: "#ffffff",
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting
              ? bn
                ? "মুছে ফেলা হচ্ছে..."
                : "Deleting..."
              : bn
              ? "ডিলিট করুন"
              : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
};
