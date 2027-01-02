import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Language } from "../../types/studio";
import { deleteDiskPath, isTauriRuntime, ProjectTreeNode } from "../../utils/tauri";
import { WorkspaceDeleteModal } from "../workspace/WorkspaceDeleteModal";

interface SectionClearResetButtonProps {
  language: Language;
  sectionLabel: string;
  sectionLabelBn: string;
  folderName: string;
  activeProjectPath?: string | null;
  localStorageKeys?: string[];
  onAfterReset: () => void;
}

export const SectionClearResetButton: React.FC<SectionClearResetButtonProps> = ({
  language,
  sectionLabel,
  sectionLabelBn,
  folderName,
  activeProjectPath,
  localStorageKeys = [],
  onAfterReset,
}) => {
  const bn = language === "bn";
  const [open, setOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const cleanFolder = folderName.replace(/^\/+|\/+$/g, "");
  const pendingNode: ProjectTreeNode | null = open
    ? {
        name: bn
          ? `${sectionLabelBn} — শুধু "${cleanFolder}/" ফোল্ডারের সব ফাইল ও ডেটা রিসেট হবে`
          : `${sectionLabel} — clears only "${cleanFolder}/" files & state`,
        path: `${cleanFolder}/`,
        rel_path: `${cleanFolder}/`,
        is_dir: true,
        size_bytes: 0,
        ext: "",
        children: [],
      }
    : null;

  const handleConfirm = async () => {
    setResetting(true);
    try {
      if (isTauriRuntime() && activeProjectPath?.trim() && cleanFolder) {
        const root = activeProjectPath.replace(/[\\/]+$/, "");
        const sep = root.includes("\\") ? "\\" : "/";
        const target = `${root}${sep}${cleanFolder.replace(/\//g, sep)}`;
        try {
          await deleteDiskPath(target);
        } catch {
          // Folder may not exist on disk yet — safe to continue resetting UI state
        }
      }
      try {
        localStorageKeys.forEach((k) => window.localStorage.removeItem(k));
      } catch {
        // Ignore storage errors
      }
      onAfterReset();
    } finally {
      setResetting(false);
      setOpen(false);
    }
  };

  return (
    <div className="mb-2 flex justify-end">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
        title={
          bn
            ? `শুধু ${sectionLabelBn} (${cleanFolder}/) ক্লিয়ার ও রিসেট করুন — পুরো প্রজেক্ট নয়`
            : `Clear & reset only ${sectionLabel} (${cleanFolder}/) — not the whole project`
        }
      >
        <RotateCcw className="h-3 w-3" />
        {bn ? "ক্লিয়ার ও রিসেট" : "Clear & Reset"}
      </button>
      <WorkspaceDeleteModal
        node={pendingNode}
        language={language}
        deleting={resetting}
        onCancel={() => {
          if (!resetting) setOpen(false);
        }}
        onConfirm={() => {
          void handleConfirm();
        }}
      />
    </div>
  );
};
