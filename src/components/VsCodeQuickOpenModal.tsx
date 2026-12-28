import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, FileText, X } from "lucide-react";
import { ProjectTreeNode } from "../utils/tauri";

export interface VsCodeQuickOpenModalProps {
  isOpen: boolean;
  files: ProjectTreeNode[];
  targetGroup: "left" | "right";
  onClose: () => void;
  onSelectFile: (node: ProjectTreeNode, group: "left" | "right") => void;
}

export const VsCodeQuickOpenModal: React.FC<VsCodeQuickOpenModalProps> = ({
  isOpen,
  files,
  targetGroup,
  onClose,
  onSelectFile,
}) => {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = files.filter((f) => !f.is_dir);
    if (!q) return list.slice(0, 40);
    return list
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.rel_path.toLowerCase().includes(q)
      )
      .slice(0, 40);
  }, [files, query]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && filtered[activeIdx]) {
      e.preventDefault();
      onSelectFile(filtered[activeIdx], targetGroup);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-start justify-center bg-black/50 pt-20 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl border shadow-2xl"
        style={{ backgroundColor: "#1f242c", borderColor: "#3c3c3c" }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div
          className="flex items-center gap-2 border-b px-3 py-2.5"
          style={{ borderColor: "#2e3440" }}
        >
          <Search className="h-4 w-4 text-teal-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder={`Go to file in ${targetGroup.toUpperCase()} editor group (Ctrl+P)...`}
            className="w-full bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto py-1">
          {filtered.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-slate-500">
              No matching files found.
            </p>
          ) : (
            filtered.map((file, idx) => (
              <button
                key={file.path}
                type="button"
                onClick={() => {
                  onSelectFile(file, targetGroup);
                  onClose();
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs transition"
                style={{
                  backgroundColor: idx === activeIdx ? "#0e639c" : "transparent",
                  color: idx === activeIdx ? "#ffffff" : "#d4d4d4",
                }}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-3.5 w-3.5 shrink-0 opacity-80" />
                  <span className="truncate font-semibold">{file.name}</span>
                </span>
                <span className="truncate font-mono text-[10.5px] opacity-65">
                  {file.rel_path}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
