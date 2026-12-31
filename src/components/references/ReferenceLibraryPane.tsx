import React, { useRef, useState } from "react";
import {
  FileText,
  Film,
  Image as ImageIcon,
  Music,
  Plus,
  Search,
  Sparkles,
  Upload,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { Language } from "../../types/studio";
import {
  ReferenceGroup,
  ReferenceItem,
  REFERENCE_ROLE_OPTIONS,
} from "../../types/references";
import { ReferenceThumbnail } from "./ReferenceThumbnail";

interface ReferenceLibraryPaneProps {
  language: Language;
  items: ReferenceItem[];
  activeGroup: ReferenceGroup | "all";
  onChangeGroup: (g: ReferenceGroup | "all") => void;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggleEnabled: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onRejectDrop?: (msg: string) => void;
  onImportFiles: (files: FileList | File[]) => void;
  onAddTextReference: (title: string, content: string) => void;
}

const GROUP_ICONS: Record<ReferenceGroup, React.ComponentType<{ className?: string }>> = {
  image: ImageIcon,
  audio: Music,
  video: Film,
  text: FileText,
};

export const ReferenceLibraryPane: React.FC<ReferenceLibraryPaneProps> = ({
  language,
  items,
  activeGroup,
  onChangeGroup,
  selectedId,
  onSelect,
  onToggleEnabled,
  onDeleteItem,
  onRejectDrop,
  onImportFiles,
  onAddTextReference,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [showTextForm, setShowTextForm] = useState(false);
  const [textTitle, setTextTitle] = useState("");
  const [textBody, setTextBody] = useState("");

  const bn = language === "bn";

  const filtered = items.filter((item) => {
    if (activeGroup !== "all" && item.group !== activeGroup) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      item.name.toLowerCase().includes(q) ||
      item.role.toLowerCase().includes(q) ||
      (item.userNotes || "").toLowerCase().includes(q) ||
      (item.analysis?.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  });

  const tabs: Array<{ id: ReferenceGroup | "all"; label: string }> = [
    { id: "all", label: bn ? "সব" : "All" },
    { id: "image", label: bn ? "ইমেজ" : "Image" },
    { id: "video", label: bn ? "ভিডিও" : "Video" },
    { id: "audio", label: bn ? "অডিও" : "Audio" },
    { id: "text", label: bn ? "টেক্সট" : "Text" },
  ];

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const itemsList = e.dataTransfer.items;
    const validFiles: File[] = [];
    let skippedDirs = 0;

    if (itemsList && itemsList.length > 0) {
      for (let i = 0; i < itemsList.length; i++) {
        const entry = itemsList[i].webkitGetAsEntry?.();
        if (entry?.isDirectory) {
          skippedDirs++;
          continue;
        }
        const f = itemsList[i].getAsFile();
        if (f) validFiles.push(f);
      }
    } else if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validFiles.push(...Array.from(e.dataTransfer.files));
    }

    if (skippedDirs > 0) {
      onRejectDrop?.(
        bn
          ? "রেফারেন্স অ্যানালাইজারে ফোল্ডার ইম্পোর্ট করা যাবে না। শুধুমাত্র ফাইল ড্র্যাগ-ড্রপ করুন (প্রজেক্ট ফোল্ডার শুধুমাত্র Project ট্যাবে ওপেন হয়)।"
          : "Folders cannot be imported in Reference Analyzer. Drop individual files only (open project folders inside the Project tab)."
      );
    }
    if (validFiles.length > 0) {
      onImportFiles(validFiles);
    }
  };

  const submitTextRef = () => {
    if (!textTitle.trim() && !textBody.trim()) return;
    onAddTextReference(
      textTitle.trim() || (bn ? "টেক্সট রেফারেন্স" : "Text Reference"),
      textBody.trim()
    );
    setTextTitle("");
    setTextBody("");
    setShowTextForm(false);
  };

  return (
    <div className="flex h-full max-h-[520px] min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 lg:max-h-full">
      {/* Header & actions (Pinned) */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3 py-2.5">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-200">
          {bn ? "রেফারেন্স লাইব্রেরি" : "Reference Library"} ({items.length})
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowTextForm((v) => !v)}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-teal-500/60 hover:text-teal-300"
            title={bn ? "টেক্সট রেফারেন্স যোগ করুন" : "Add Text Reference"}
          >
            <Plus className="h-3 w-3" />
            {bn ? "টেক্সট" : "Text"}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 rounded-lg bg-teal-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-teal-500"
          >
            <Upload className="h-3 w-3" />
            {bn ? "আপলোড" : "Add"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,audio/*,.txt,.md,.json,.csv"
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) onImportFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {/* Inline Text Reference Form */}
      {showTextForm && (
        <div className="space-y-2 border-b border-slate-800 bg-slate-950/70 p-3">
          <input
            type="text"
            value={textTitle}
            onChange={(e) => setTextTitle(e.target.value)}
            placeholder={bn ? "শিরোনাম (যেমন: স্টাইল গাইড)" : "Title (e.g., Style Guide)"}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          />
          <textarea
            value={textBody}
            onChange={(e) => setTextBody(e.target.value)}
            rows={3}
            placeholder={bn ? "স্ক্রিপ্ট, টোন, লোর বা রেফারেন্স নোট পেস্ট করুন..." : "Paste script, tone, lore, or style rules..."}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowTextForm(false)}
              className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-300"
            >
              {bn ? "বাতিল" : "Cancel"}
            </button>
            <button
              type="button"
              onClick={submitTextRef}
              className="rounded-lg bg-teal-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-500"
            >
              {bn ? "সংরক্ষণ" : "Save"}
            </button>
          </div>
        </div>
      )}

      {/* Group Tabs (Pinned) */}
      <div className="flex shrink-0 gap-1 border-b border-slate-800 px-2 py-2">
        {tabs.map((tab) => {
          const active = activeGroup === tab.id;
          const count =
            tab.id === "all"
              ? items.length
              : items.filter((i) => i.group === tab.id).length;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeGroup(tab.id)}
              className={`flex-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold transition ${
                active
                  ? "bg-teal-500/20 text-teal-300 border border-teal-500/40"
                  : "text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-transparent"
              }`}
            >
              {tab.label}
              <span className="ml-1 opacity-70">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Search (Pinned — scrolling starts strictly below this bar) */}
      <div className="shrink-0 border-b border-slate-800 p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={bn ? "ট্যাগ, নাম বা রোল খুঁজুন..." : "Filter name, role, tags..."}
            className="w-full rounded-lg border border-slate-700 bg-slate-950/70 py-1.5 pl-8 pr-2.5 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Drag & Drop List */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`min-h-0 flex-1 space-y-1.5 overflow-y-auto p-2 transition ${
          isDragging ? "bg-teal-500/10 ring-2 ring-inset ring-teal-500/50" : ""
        }`}
      >
        {filtered.length === 0 ? (
          <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 p-4 text-center">
            <Upload className="mb-2 h-5 w-5 text-slate-500" />
            <p className="text-xs font-medium text-slate-400">
              {bn
                ? "ইমেজ, অডিও, ভিডিও বা টেক্সট ফাইল এখানে ড্র্যাগ-ড্রপ করুন"
                : "Drag & drop image, audio, video, or text files here"}
            </p>
            <p className="mt-1 text-[10px] text-slate-500">09_references/</p>
          </div>
        ) : (
          filtered.map((item) => {
            const selected = item.id === selectedId;
            const roleMeta = REFERENCE_ROLE_OPTIONS[item.group].find(
              (r) => r.value === item.role
            );
            return (
              <div
                key={item.id}
                onClick={() => onSelect(item.id)}
                className={`group flex cursor-pointer items-center gap-2 rounded-xl border p-2 transition ${
                  selected
                    ? "border-teal-500/60 bg-teal-500/15"
                    : "border-slate-800 bg-slate-950/40 hover:border-slate-700 hover:bg-slate-800/50"
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleEnabled(item.id);
                  }}
                  title={item.enabled ? (bn ? "সক্রিয়" : "Active") : (bn ? "নিষ্ক্রিয়" : "Muted")}
                  className="shrink-0 text-teal-400 hover:scale-105"
                >
                  {item.enabled ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-500" />
                  )}
                </button>
                <ReferenceThumbnail item={item} sizeClass="h-12 w-12" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-semibold text-slate-100">
                      {item.name}
                    </span>
                    {item.analysis && (
                      <Sparkles className="h-3 w-3 shrink-0 text-emerald-400" />
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                    <span className="truncate">
                      {roleMeta ? (bn ? roleMeta.labelBn : roleMeta.labelEn) : item.role}
                    </span>
                    <span>•</span>
                    <span className="font-mono text-teal-300">
                      {Math.round(item.weight * 100)}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
