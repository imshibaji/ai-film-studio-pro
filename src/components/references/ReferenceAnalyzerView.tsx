import React, { useCallback, useEffect, useState } from "react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  CheckCircle2,
  ClipboardCopy,
  Layers,
  Loader2,
  Redo2,
  RotateCcw,
  Undo2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { ApiProviderConfig, AudienceProfile, Language, StudioTab } from "../../types/studio";
import {
  defaultRoleForGroup,
  FilmConceptFromRefs,
  inferReferenceGroupFromFile,
  isSupportedTextFile,
  ReferenceGroup,
  ReferenceItem,
} from "../../types/references";
import { usePersistedState } from "../../hooks/usePersistedState";
import {
  buildReferencePromptBlock,
  joinPath,
  loadConceptFromRefs,
  loadReferencesIndex,
  saveAnalysisCache,
  saveConceptFromRefs,
  saveReferencesIndex,
} from "../../utils/referenceStorage";
import {
  analyzeReferenceItem,
  extractVideoKeyframes,
  generateConceptFromReferences,
  probeReferenceMedia,
} from "../../utils/referenceAnalyzer";
import { copyFileToDir, deleteDiskPath, extractPdfText, isDirectoryPath, isTauriRuntime, runFfmpegScript, writeTextFile } from "../../utils/tauri";
import { ReferenceLibraryPane } from "./ReferenceLibraryPane";
import { ReferencePreviewPane } from "./ReferencePreviewPane";
import { ConceptDiffReviewModal, clearConceptDraftPending, markConceptDraftPending } from "./ConceptDiffReviewModal";
import { ReferenceResetModal } from "./ReferenceResetModal";
import { ReferenceInspectorPane } from "./ReferenceInspectorPane";
import { ReferenceDetailedReportPanel } from "./ReferenceDetailedReportPanel";

interface ReferenceAnalyzerViewProps {
  language: Language;
  activeProjectPath?: string;
  activeProjectName?: string;
  providers: ApiProviderConfig[];
  audience?: AudienceProfile;
  onChangeAudience?: (next: AudienceProfile) => void;
  onNavigateStudio: (tab: StudioTab) => void;
  addDebugLog?: (level: "info" | "warn" | "error", msg: string) => void;
}

export const ReferenceAnalyzerView: React.FC<ReferenceAnalyzerViewProps> = ({
  language,
  activeProjectPath,
  activeProjectName,
  providers,
  audience,
  onChangeAudience,
  onNavigateStudio,
  addDebugLog,
}) => {
  const bn = language === "bn";
  const [items, setItems] = useState<ReferenceItem[]>([]);
  const [activeGroup, setActiveGroup] = usePersistedState<ReferenceGroup | "all">(
    "ref_analyzer_group",
    "all"
  );
  const [selectedId, setSelectedId] = usePersistedState<string | null>(
    "ref_analyzer_selected_id",
    null
  );
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [analyzing, setAnalyzing] = useState(false);
  const [batchAnalyzing, setBatchAnalyzing] = useState(false);
  const [extractingFrames, setExtractingFrames] = useState(false);
  const [capturingSnapshot, setCapturingSnapshot] = useState(false);
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [generatingConcept, setGeneratingConcept] = useState(false);
  const [concept, setConcept] = useState<FilmConceptFromRefs | null>(null);
  const [showConceptDiff, setShowConceptDiff] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [refPast, setRefPast] = useState<Array<{ items: ReferenceItem[]; concept: FilmConceptFromRefs | null }>>([]);
  const [refFuture, setRefFuture] = useState<Array<{ items: ReferenceItem[]; concept: FilmConceptFromRefs | null }>>([]);

  const pushRefHistory = (snapItems: ReferenceItem[], snapConcept: FilmConceptFromRefs | null) => {
    setRefPast((prev) => [...prev.slice(-19), { items: snapItems.map((x) => ({ ...x })), concept: snapConcept ? { ...snapConcept } : null }]);
    setRefFuture([]);
  };

  const handleRefUndo = async () => {
    if (refPast.length === 0) return;
    const prev = refPast[refPast.length - 1];
    setRefPast((p) => p.slice(0, -1));
    setRefFuture((f) => [{ items: items.map((x) => ({ ...x })), concept: concept ? { ...concept } : null }, ...f.slice(0, 19)]);
    await persistItems(prev.items);
    setConcept(prev.concept);
    if (prev.concept) await saveConceptFromRefs(prev.concept, activeProjectPath);
    setStatusMsg(bn ? "আগের অ্যানালাইসিস অবস্থায় ফিরিয়ে আনা হয়েছে (Undo)।" : "Restored previous analysis state (Undo).");
  };

  const handleRefRedo = async () => {
    if (refFuture.length === 0) return;
    const next = refFuture[0];
    setRefFuture((f) => f.slice(1));
    setRefPast((p) => [...p.slice(-19), { items: items.map((x) => ({ ...x })), concept: concept ? { ...concept } : null }]);
    await persistItems(next.items);
    setConcept(next.concept);
    if (next.concept) await saveConceptFromRefs(next.concept, activeProjectPath);
    setStatusMsg(bn ? "অ্যানালাইসিস পরিবর্তন পুনরায় প্রয়োগ করা হয়েছে (Redo)।" : "Reapplied analysis state (Redo).");
  };

  const handleClearSelectedAnalysis = async () => {
    if (!selectedItem || !selectedItem.analysis) return;
    pushRefHistory(items, concept);
    const updated: ReferenceItem = { ...selectedItem, analysis: undefined, updatedAt: new Date().toISOString() };
    const next = items.map((i) => (i.id === selectedItem.id ? updated : i));
    await persistItems(next);
    setStatusMsg(bn ? `"${selectedItem.name}"-এর অ্যানালাইসিস ক্লিন করা হয়েছে (Undo করে ফেরানো যাবে)।` : `Cleared analysis for "${selectedItem.name}" (Undo to restore).`);
  };

  const handleClearAllAnalysis = async () => {
    pushRefHistory(items, concept);
    const now = new Date().toISOString();
    const next = items.map((i) => (i.analysis ? { ...i, analysis: undefined, updatedAt: now } : i));
    await persistItems(next);
    setStatusMsg(bn ? "সব অ্যানালাইসিস রিপোর্ট রিসেট করা হয়েছে — ফাইলগুলো নিরাপদ আছে (Undo করে ফেরানো যাবে)।" : "Reset all analysis reports — files kept safe (Undo to restore).");
  };

  const handleClearConceptDraft = async () => {
    if (!concept) return;
    pushRefHistory(items, concept);
    setConcept(null);
    clearConceptDraftPending(activeProjectPath);
    setStatusMsg(bn ? "সিন্থেসাইজড কনসেপ্ট ড্রাফট ক্লিন করা হয়েছে (Undo করে ফেরানো যাবে)।" : "Cleared synthesized concept draft (Undo to restore).");
  };
  const [directLiteralMode, setDirectLiteralMode] = usePersistedState<boolean>("afas_ref_direct_literal_mode_v1", true);
  const [llmProvId, setLlmProvId] = usePersistedState<string>("afas_ref_llm_prov_v1", "");
  const [llmModelId, setLlmModelId] = usePersistedState<string>("afas_ref_llm_model_v1", "");
  const [copiedBlock, setCopiedBlock] = useState(false);
  const [loadingProject, setLoadingProject] = useState(false);

  // Strictly reset & reload references/concept from disk whenever the active project changes
  useEffect(() => {
    let cancelled = false;
    setLoadingProject(true);
    setItems([]);
    setConcept(null);
    setStatusMsg("");
    setErrorMsg("");
    setRefPast([]);
    setRefFuture([]);
    Promise.all([loadReferencesIndex(activeProjectPath), loadConceptFromRefs(activeProjectPath)])
      .then(([idx, c]) => {
        if (cancelled) return;
        const nextItems = Array.isArray(idx?.items) ? idx.items : [];
        setItems(nextItems);
        setConcept(c || null);
        setSelectedId((prev) => (prev && nextItems.some((x) => x.id === prev) ? prev : nextItems[0]?.id || null));
        window.dispatchEvent(new Event("afas_references_updated"));
      })
      .finally(() => {
        if (!cancelled) setLoadingProject(false);
      });
    return () => { cancelled = true; };
  }, [activeProjectPath]);

  const persistItems = async (next: ReferenceItem[]) => {
    setItems(next);
    await saveReferencesIndex(
      { version: 1, updatedAt: new Date().toISOString(), items: next },
      activeProjectPath
    );
    window.dispatchEvent(new Event("afas_references_updated"));
  };

  const selectedItem = items.find((i) => i.id === selectedId) || null;

  const handleImportFiles = async (fileList: FileList | File[]) => {
    setErrorMsg("");
    const arr = Array.from(fileList);
    if (arr.length === 0) return;

    const added: ReferenceItem[] = [];
    for (const file of arr) {
      const group = inferReferenceGroupFromFile(file.name, file.type);
      const id = `ref-${group}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const folderMap: Record<ReferenceGroup, string> = {
        image: "images",
        audio: "audio",
        video: "videos",
        text: "texts",
      };
      const relPath = `09_references/${folderMap[group]}/${file.name}`;
      let diskPath: string | undefined;
      let previewUrl: string | undefined;
      let textContent: string | undefined;

      if (group === "text" && isSupportedTextFile(file.name)) {
        textContent = await file.text().catch(() => "");
        if (isTauriRuntime() && activeProjectPath?.trim()) {
          const target = joinPath(activeProjectPath, relPath);
          await writeTextFile(target, textContent).catch(() => {});
          diskPath = target;
        }
      } else {
        previewUrl = URL.createObjectURL(file);
        const maybePath = (file as File & { path?: string }).path;
        if (isTauriRuntime() && activeProjectPath?.trim() && maybePath) {
          try {
            const destDir = joinPath(activeProjectPath, `09_references/${folderMap[group]}`);
            diskPath = await copyFileToDir(maybePath, destDir, file.name);
          } catch {
            diskPath = maybePath;
          }
        }
      }

      let refItem: ReferenceItem = {
        id,
        name: file.name,
        group,
        role: defaultRoleForGroup(group),
        scope: "global",
        weight: 0.75,
        relPath,
        diskPath,
        previewUrl,
        textContent,
        meta: {
          sizeBytes: file.size,
          fileExt: file.name.split(".").pop()?.toLowerCase(),
        },
        enabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      if (diskPath && group !== "text") {
        refItem = await probeReferenceMedia(refItem);
      }
      added.push(refItem);
    }

    const next = [...added, ...items];
    await persistItems(next);
    setSelectedId(added[0].id);
    setStatusMsg(
      bn
        ? `${added.length}টি রেফারেন্স 09_references/-এ যুক্ত হয়েছে।`
        : `Added ${added.length} reference(s) to 09_references/.`
    );
    addDebugLog?.("info", `[ReferenceAnalyzer] Imported ${added.length} reference(s).`);
  };

  const handleAddTextReference = async (title: string, content: string) => {
    const id = `ref-text-${Date.now()}`;
    const safeName = `${title.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40) || "note"}.md`;
    const relPath = `09_references/texts/${safeName}`;
    let diskPath: string | undefined;
    if (isTauriRuntime() && activeProjectPath?.trim()) {
      diskPath = joinPath(activeProjectPath, relPath);
      await writeTextFile(diskPath, content).catch(() => {});
    }
    const newItem: ReferenceItem = {
      id,
      name: title,
      group: "text",
      role: "script_style",
      scope: "global",
      weight: 0.8,
      relPath,
      diskPath,
      textContent: content,
      enabled: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = [newItem, ...items];
    await persistItems(next);
    setSelectedId(id);
  };

  const handleUpdateSelected = async (patch: Partial<ReferenceItem>) => {
    if (!selectedItem) return;
    const next = items.map((i) =>
      i.id === selectedItem.id
        ? { ...i, ...patch, updatedAt: new Date().toISOString() }
        : i
    );
    await persistItems(next);
  };

  const handleToggleEnabled = async (id: string) => {
    const next = items.map((i) =>
      i.id === id ? { ...i, enabled: !i.enabled, updatedAt: new Date().toISOString() } : i
    );
    await persistItems(next);
  };


  // Import real local disk file paths dropped via Tauri native drag-and-drop (strictly rejects folders!)
  const handleImportNativePaths = useCallback(
    async (paths: string[]) => {
      if (!paths.length) return;
      setErrorMsg("");
      const folderMap: Record<ReferenceGroup, string> = {
        image: "images",
        audio: "audio",
        video: "videos",
        text: "texts",
      };
      const added: ReferenceItem[] = [];
      let rejectedFolders = 0;

      for (const rawPath of paths) {
        const isDir = await isDirectoryPath(rawPath).catch(() => false);
        if (isDir) {
          rejectedFolders++;
          continue;
        }
        const fileName = rawPath.split(/[/\\]/).pop() || "reference";
        const group = inferReferenceGroupFromFile(fileName);
        const id = `ref-${group}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const relPath = `09_references/${folderMap[group]}/${fileName}`;
        let diskPath = rawPath;

        if (activeProjectPath?.trim()) {
          try {
            const destDir = joinPath(activeProjectPath, `09_references/${folderMap[group]}`);
            diskPath = await copyFileToDir(rawPath, destDir, fileName);
          } catch {
            diskPath = rawPath;
          }
        }

        let refItem: ReferenceItem = {
          id,
          name: fileName,
          group,
          role: defaultRoleForGroup(group),
          scope: "global",
          weight: 0.75,
          relPath,
          diskPath,
          meta: { fileExt: fileName.split(".").pop()?.toLowerCase() },
          enabled: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        if (group !== "text") {
          refItem = await probeReferenceMedia(refItem);
        } else if (fileName.toLowerCase().endsWith(".pdf") && isTauriRuntime()) {
          try {
            const pdfTxt = await extractPdfText(diskPath);
            if (pdfTxt) refItem.textContent = pdfTxt;
          } catch {
            // Optional extraction — user can click Extract PDF Text later
          }
        }
        added.push(refItem);
      }

      if (rejectedFolders > 0) {
        setErrorMsg(
          bn
            ? "রেফারেন্স অ্যানালাইজারে ফোল্ডার ইম্পোর্ট করা যাবে না। শুধুমাত্র ফাইল ড্র্যাগ-ড্রপ করুন (প্রজেক্ট ফোল্ডার শুধুমাত্র Project ট্যাবে ওপেন হয়)।"
            : "Folders cannot be imported in Reference Analyzer. Drop individual files only (open project folders inside the Project tab)."
        );
      }
      if (added.length > 0) {
        const next = [...added, ...items];
        await persistItems(next);
        setSelectedId(added[0].id);
        setStatusMsg(
          bn
            ? `${added.length}টি ফাইল 09_references/-এ যুক্ত হয়েছে।`
            : `Imported ${added.length} file(s) into 09_references/.`
        );
        addDebugLog?.("info", `[ReferenceAnalyzer] Imported ${added.length} file(s) via native drop.`);
      }
    },
    [activeProjectPath, addDebugLog, bn, items]
  );

  // Native Tauri drag-and-drop scoped ONLY while Reference Analyzer is mounted
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | undefined;
    try {
      getCurrentWebview()
        .onDragDropEvent((event) => {
          if (event.payload.type === "drop") {
            const paths = event.payload.paths || [];
            if (paths.length > 0) {
              void handleImportNativePaths(paths);
            }
          }
        })
        .then((fn) => {
          unlisten = fn;
        })
        .catch(() => {});
    } catch {
      // Ignore outside native webview
    }
    return () => {
      if (unlisten) unlisten();
    };
  }, [handleImportNativePaths]);

  const handleDeleteById = (targetId: string) => {
    const target = items.find((i) => i.id === targetId);
    if (!target) return;
    setPendingDeleteId(targetId);
  };

  const confirmDeletePending = async () => {
    const targetId = pendingDeleteId;
    setPendingDeleteId(null);
    if (!targetId) return;
    const target = items.find((i) => i.id === targetId);
    if (!target) return;

    // Delete file, analysis cache, and extracted frames from disk when in Tauri mode
    if (isTauriRuntime()) {
      if (target.diskPath && target.diskPath.includes("09_references")) {
        await deleteDiskPath(target.diskPath).catch(() => {});
      }
      if (activeProjectPath?.trim()) {
        await deleteDiskPath(
          joinPath(activeProjectPath, `09_references/analysis_cache/${target.id}.json`)
        ).catch(() => {});
        await deleteDiskPath(
          joinPath(activeProjectPath, `09_references/extracted_frames/${target.id}`)
        ).catch(() => {});
      }
    }

    const next = items.filter((i) => i.id !== targetId);
    await persistItems(next);
    if (selectedId === targetId) {
      setSelectedId(next[0]?.id || null);
    }
    setStatusMsg(
      bn
        ? `"${target.name}" তালিকা ও ডিস্ক ফোল্ডার থেকে মুছে ফেলা হয়েছে।`
        : `Deleted "${target.name}" from library and disk.`
    );
  };

  const handleDeleteSelected = async () => {
    if (!selectedItem) return;
    await handleDeleteById(selectedItem.id);
  };

  const handleExtractPdfText = async () => {
    if (!selectedItem?.diskPath) return;
    setExtractingPdf(true);
    setErrorMsg("");
    try {
      setStatusMsg(bn ? "PDF থেকে টেক্সট এক্সট্রাক্ট হচ্ছে..." : "Extracting text from PDF...");
      const pdfTxt = await extractPdfText(selectedItem.diskPath);
      await handleUpdateSelected({ textContent: pdfTxt });
      setStatusMsg(
        bn
          ? `"${selectedItem.name}" থেকে টেক্সট এক্সট্রাক্ট সম্পন্ন!`
          : `Extracted ${pdfTxt.length} characters from "${selectedItem.name}".`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setExtractingPdf(false);
    }
  };

  const handleExtractFrames = async () => {
    if (!selectedItem || !activeProjectPath) return;
    setExtractingFrames(true);
    setErrorMsg("");
    try {
      setStatusMsg(bn ? "FFmpeg দিয়ে কী-ফ্রেম এক্সট্রাক্ট হচ্ছে..." : "Extracting keyframes via FFmpeg...");
      const frames = await extractVideoKeyframes(selectedItem, activeProjectPath, 6);
      await handleUpdateSelected({ extractedFrames: frames });
      setStatusMsg(
        bn
          ? `${frames.length}টি কী-ফ্রেম সংরক্ষিত হয়েছে।`
          : `Extracted ${frames.length} keyframe(s) to 09_references/extracted_frames/.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setExtractingFrames(false);
    }
  };

  const handleCaptureSnapshot = async (timestampSec: number, fallbackDataUrl?: string) => {
    if (!selectedItem || selectedItem.group !== "video") return;
    setCapturingSnapshot(true);
    setErrorMsg("");
    const safeSec = Math.max(0, Number.isFinite(timestampSec) ? timestampSec : 0);
    const labelTs = `${safeSec.toFixed(1)}s`;
    try {
      let savedFrame: string | undefined;
      if (isTauriRuntime() && activeProjectPath?.trim() && selectedItem.diskPath) {
        const outDir = joinPath(activeProjectPath, `09_references/extracted_frames/${selectedItem.id}`);
        const snapName = `snapshot_${Math.round(safeSec * 1000)}_${Date.now().toString().slice(-4)}.jpg`;
        const outPath = joinPath(outDir, snapName);
        const safeOutDir = outDir.replace(/"/g, '\\"');
        const safeInput = selectedItem.diskPath.replace(/"/g, '\\"');
        const safeOut = outPath.replace(/"/g, '\\"');
        const script = [
          `mkdir -p "${safeOutDir}"`,
          `ffmpeg -y -ss ${safeSec.toFixed(3)} -i "${safeInput}" -frames:v 1 -q:v 2 "${safeOut}"`,
        ].join("\n");
        const res = await runFfmpegScript(script, activeProjectPath);
        if (!res.success && res.exit_code !== 0) {
          throw new Error(res.stderr || "FFmpeg snapshot capture failed.");
        }
        savedFrame = outPath;
      } else if (fallbackDataUrl) {
        savedFrame = fallbackDataUrl;
      } else {
        throw new Error(
          bn
            ? "স্ন্যাপশট নিতে প্রজেক্ট ফোল্ডার ওপেন থাকা বা ভিডিও লোড থাকা দরকার।"
            : "Snapshot requires an open project folder (Tauri FFmpeg) or a loaded video frame."
        );
      }

      const prevFrames = selectedItem.extractedFrames || [];
      await handleUpdateSelected({ extractedFrames: [...prevFrames, savedFrame] });
      setStatusMsg(
        bn
          ? `${labelTs} পজিশনের স্ন্যাপশট সেভ হয়েছে!`
          : `Saved video snapshot at ${labelTs} into extracted frames!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setCapturingSnapshot(false);
    }
  };

  const handleSaveFrameAsImage = async (framePathOrDataUrl: string, frameIndex: number) => {
    if (!selectedItem) return;
    setErrorMsg("");
    try {
      const isDataUrl = framePathOrDataUrl.startsWith("data:") || framePathOrDataUrl.startsWith("blob:");
      const ext = isDataUrl
        ? (framePathOrDataUrl.startsWith("data:image/png") ? "png" : "jpg")
        : (framePathOrDataUrl.split(".").pop()?.toLowerCase() || "jpg");
      const baseSlug = selectedItem.name
        .replace(/\.[^.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 30) || "video";
      const fileName = `${baseSlug}_snap_${String(frameIndex + 1).padStart(2, "0")}_${Date.now().toString().slice(-4)}.${ext}`;
      const relPath = `09_references/images/${fileName}`;
      let diskPath: string | undefined;
      let previewUrl: string | undefined;

      if (isDataUrl) {
        previewUrl = framePathOrDataUrl;
      } else if (isTauriRuntime() && activeProjectPath?.trim()) {
        const destDir = joinPath(activeProjectPath, "09_references/images");
        diskPath = await copyFileToDir(framePathOrDataUrl, destDir, fileName);
      } else {
        diskPath = framePathOrDataUrl;
        previewUrl = framePathOrDataUrl;
      }

      const id = `ref-image-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let newImageItem: ReferenceItem = {
        id,
        name: fileName,
        group: "image",
        role: "style_overall",
        scope: "global",
        weight: 0.75,
        relPath,
        diskPath,
        previewUrl,
        meta: { fileExt: ext },
        userNotes: `Snapshot captured from video reference "${selectedItem.name}" (Frame #${frameIndex + 1}).`,
        enabled: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      if (diskPath) {
        newImageItem = await probeReferenceMedia(newImageItem);
      }

      const next = [newImageItem, ...items];
      await persistItems(next);
      if (activeGroup !== "all" && activeGroup !== "image") {
        setActiveGroup("image");
      }
      setSelectedId(newImageItem.id);
      setStatusMsg(
        bn
          ? `"${fileName}" ইমেজ রেফারেন্স হিসেবে 09_references/images/-এ সেভ হয়েছে — এখন এটি আলাদাভাবে Image Analyze করুন!`
          : `Saved "${fileName}" to 09_references/images/ — ready for standalone Image Analysis!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleAnalyzeSingle = async () => {
    if (!selectedItem) return;
    setAnalyzing(true);
    setErrorMsg("");
    try {
      pushRefHistory(items, concept);
      const analysis = await analyzeReferenceItem(selectedItem, providers, setStatusMsg, directLiteralMode, llmProvId || undefined, llmModelId || undefined);
      const updated = { ...selectedItem, analysis, updatedAt: new Date().toISOString() };
      const next = items.map((i) => (i.id === selectedItem.id ? updated : i));
      await persistItems(next);
      await saveAnalysisCache(updated, activeProjectPath);
      setStatusMsg(bn ? `"${selectedItem.name}" অ্যানালাইজ সম্পন্ন!` : `Analyzed "${selectedItem.name}" successfully.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBatchAnalyze = async () => {
    const targets = items.filter((i) => i.enabled && !i.analysis);
    if (targets.length === 0) {
      setStatusMsg(bn ? "সব সক্রিয় রেফারেন্স আগেই অ্যানালাইজ করা আছে।" : "All enabled references are already analyzed.");
      return;
    }
    setBatchAnalyzing(true);
    setErrorMsg("");
    pushRefHistory(items, concept);
    let current = [...items];
    try {
      for (const target of targets) {
        const analysis = await analyzeReferenceItem(target, providers, setStatusMsg, directLiteralMode, llmProvId || undefined, llmModelId || undefined);
        const updated = { ...target, analysis, updatedAt: new Date().toISOString() };
        current = current.map((i) => (i.id === target.id ? updated : i));
        await persistItems(current);
        await saveAnalysisCache(updated, activeProjectPath);
      }
      setStatusMsg(bn ? `${targets.length}টি রেফারেন্স ব্যাচ অ্যানালাইজ সম্পন্ন!` : `Batch analyzed ${targets.length} reference(s).`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBatchAnalyzing(false);
    }
  };

  const handleGenerateConcept = async () => {
    setGeneratingConcept(true);
    setErrorMsg("");
    try {
      const synthesized = await generateConceptFromReferences(items, providers, language, setStatusMsg, llmProvId || undefined, llmModelId || undefined);
      setConcept(synthesized);
      await saveConceptFromRefs(synthesized, activeProjectPath);
      markConceptDraftPending(activeProjectPath);
      setStatusMsg(
        bn
          ? "রেফারেন্স থেকে AI Film Concept ড্রাফট তৈরি হয়েছে — রিভিউ করে Approve & Merge করুন!"
          : "Generated AI Film Concept draft — review & Approve & Merge when ready."
      );
      setTimeout(() => {
        document.getElementById("synthesized-concept-card")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setGeneratingConcept(false);
    }
  };

  const handleCopyPromptBlock = async () => {
    const block = buildReferencePromptBlock(items);
    if (!block) return;
    await navigator.clipboard.writeText(block);
    setCopiedBlock(true);
    setTimeout(() => setCopiedBlock(false), 1800);
  };

  const activeCount = items.filter((i) => i.enabled).length;

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-100">
            <Layers className="h-5 w-5 text-teal-400" />
            {bn ? "রেফারেন্স অ্যানালাইজার" : "Reference Analyzer"}
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            {bn
              ? `${activeProjectName || "প্রজেক্ট"}-এর 09_references/ ফোল্ডারে ইমেজ, অডিও, ভিডিও ও টেক্সট রেফারেন্স সংরক্ষণ ও বিশ্লেষণ করুন।`
              : `Store & analyze Image, Audio, Video, and Text references inside ${activeProjectName || "Project"}/09_references/.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={activeCount === 0}
            onClick={handleCopyPromptBlock}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/60 disabled:opacity-50"
          >
            {copiedBlock ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> : <ClipboardCopy className="h-3.5 w-3.5" />}
            {copiedBlock ? (bn ? "কপি হয়েছে!" : "Copied!") : (bn ? "প্রম্পট ব্লক কপি" : "Copy Prompt Block")}
          </button>
          <button
            type="button"
            disabled={batchAnalyzing || activeCount === 0}
            onClick={handleBatchAnalyze}
            className="flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-teal-500/15 px-3 py-2 text-xs font-semibold text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
          >
            {batchAnalyzing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            {bn ? "ব্যাচ অ্যানালাইজ" : "Batch Analyze"}
          </button>
          <button
            type="button"
            disabled={generatingConcept || activeCount === 0}
            onClick={handleGenerateConcept}
            className="flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-500 disabled:opacity-50"
          >
            {generatingConcept ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wand2 className="h-3.5 w-3.5" />}
            {bn ? "কনসেপ্ট ও রিসোর্স তৈরি" : "Generate Film Concept"}
          </button>
          {concept && (
            <button
              type="button"
              onClick={() => document.getElementById("synthesized-concept-card")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
            >
              {bn ? "কনসেপ্ট দেখুন ↓" : "View Concept ↓"}
            </button>
          )}
          <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 p-0.5">
            <button
              type="button"
              disabled={refPast.length === 0}
              onClick={() => { void handleRefUndo(); }}
              title={bn ? "আগের অ্যানালাইসিস অবস্থায় ফিরুন (Undo)" : "Undo last analysis/clear"}
              className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={refFuture.length === 0}
              onClick={() => { void handleRefRedo(); }}
              title={bn ? "পুনরায় প্রয়োগ করুন (Redo)" : "Redo analysis/clear"}
              className="rounded-lg p-1.5 text-slate-200 hover:bg-slate-800 disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={!items.some((i) => Boolean(i.analysis)) && !concept}
              onClick={() => setShowResetModal(true)}
              title={bn ? "অ্যানালাইসিস ক্লিন ও রিসেট (ফাইল নিরাপদ থাকবে)" : "Clean / Reset analysis (keeps files safe)"}
              className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/15 disabled:opacity-35"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {bn ? "রিসেট" : "Reset"}
            </button>
          </div>
        </div>
      </div>

      {/* Status / Error Feedback */}
      {(statusMsg || errorMsg) && (
        <div
          className={`rounded-xl border px-3 py-2 text-xs font-medium ${
            errorMsg
              ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
              : "border-teal-500/40 bg-teal-500/10 text-teal-200"
          }`}
        >
          {errorMsg || statusMsg}
        </div>
      )}

      {/* 3-Column Workbench (viewport-locked desktop height with inner pane scrolling) */}
      <div className="grid min-h-[520px] grid-cols-1 gap-4 lg:h-[calc(100vh-230px)] lg:max-h-[560px] lg:grid-cols-12">
        <div className="min-h-0 lg:col-span-3 lg:h-full">
          <ReferenceLibraryPane
            language={language}
            items={items}
            activeGroup={activeGroup}
            onChangeGroup={setActiveGroup}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onToggleEnabled={handleToggleEnabled}
            onImportFiles={handleImportFiles}
            onAddTextReference={handleAddTextReference}
            onDeleteItem={(id) => { void handleDeleteById(id); }}
            onRejectDrop={(msg) => setErrorMsg(msg)}
          />
        </div>
        <div className="min-h-0 lg:col-span-6 lg:h-full">
          <ReferencePreviewPane
            language={language}
            item={selectedItem}
            extractingFrames={extractingFrames}
            onExtractFrames={handleExtractFrames}
            capturingSnapshot={capturingSnapshot}
            onCaptureSnapshot={(ts, dataUrl) => { void handleCaptureSnapshot(ts, dataUrl); }}
            onSaveFrameAsImage={(fp, idx) => { void handleSaveFrameAsImage(fp, idx); }}
            onUpdateTextContent={(text) => handleUpdateSelected({ textContent: text })}
            extractingPdf={extractingPdf}
            onExtractPdfText={() => { void handleExtractPdfText(); }}
          />
        </div>
        <div className="min-h-0 lg:col-span-3 lg:h-full">
          <ReferenceInspectorPane
            language={language}
            item={selectedItem}
            analyzing={analyzing}
            providers={providers}
            selectedProviderId={llmProvId}
            selectedModelId={llmModelId}
            onSelectProviderId={setLlmProvId}
            onSelectModelId={setLlmModelId}
            directLiteralMode={directLiteralMode}
            onToggleDirectLiteralMode={setDirectLiteralMode}
            onUpdateItem={handleUpdateSelected}
            onAnalyzeItem={handleAnalyzeSingle}
            onClearAnalysis={() => { void handleClearSelectedAnalysis(); }}
            onDeleteItem={handleDeleteSelected}
            onNavigateStudio={(tab) => {
              if (selectedItem) {
                try {
                  localStorage.setItem("afas_focused_reference_id_v1", selectedItem.id);
                } catch {}
                const tok = selectedItem.analysis?.englishPromptTokens || selectedItem.userNotes || "";
                if (tok) {
                  navigator.clipboard?.writeText(tok).catch(() => {});
                }
                if (!selectedItem.enabled) {
                  void handleToggleEnabled(selectedItem.id);
                }
              }
              window.dispatchEvent(new Event("afas_references_updated"));
              onNavigateStudio(tab);
            }}
          />
        </div>
      </div>

      {/* Detailed Report, Granular Keywords, Motion-by-String & Character Look Auto-Fill */}
      {selectedItem?.analysis && (
        <ReferenceDetailedReportPanel
          language={language}
          item={selectedItem}
          audience={audience}
          onChangeAudience={onChangeAudience}
          onNavigateStudio={onNavigateStudio}
        />
      )}

      {/* Synthesized Film Concept & Resource Checklist */}
      {concept && (
        <div id="synthesized-concept-card" className="space-y-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {bn ? "স্টেজিং ড্রাফট — রেফারেন্স থেকে তৈরি AI ফিল্ম কনসেপ্ট" : "Staging Draft — Synthesized AI Film Concept"}
              </span>
              <h3 className="text-base font-extrabold text-slate-100">{concept.title}</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowConceptDiff(true)}
                className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-500"
              >
                {bn ? "Review & Merge (Diff)" : "Review & Merge (Diff)"}
              </button>
              <button
                type="button"
                onClick={() => onNavigateStudio("audience")}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                {bn ? "ট্যাব খুলুন" : "Open Tab"}
              </button>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-slate-200">{concept.logline}</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
              <div className="mb-1 text-[10px] font-bold uppercase text-teal-400">
                Master Visual Style Guide (English)
              </div>
              <p className="font-mono text-[11px] leading-relaxed text-slate-200">
                {concept.visualStyleGuide}
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs">
              <div className="mb-1 text-[10px] font-bold uppercase text-amber-400">
                {bn ? "প্রয়োজনীয় রিসোর্স চেকলিস্ট" : "Resource Checklist"}
              </div>
              <ul className="list-disc space-y-1 pl-4 text-[11.5px] text-slate-200">
                {concept.resourceChecklist.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {showConceptDiff && concept && audience && onChangeAudience && (
        <ConceptDiffReviewModal
          language={language}
          draft={concept}
          currentAudience={audience}
          activeProjectPath={activeProjectPath}
          onClose={() => setShowConceptDiff(false)}
          onDraftSaved={(updated) => setConcept(updated)}
          onMerge={(nextAudience, summary) => {
            onChangeAudience(nextAudience);
            setStatusMsg(
              bn
                ? `মার্জ সম্পন্ন: ${summary}। হেডার থেকে Undo/Redo (Ctrl/Cmd+Z) করা যাবে।`
                : `Merged: ${summary}. Use Header Undo/Redo (Ctrl/Cmd+Z) anytime.`
            );
          }}
        />
      )}

      {showResetModal && (
        <ReferenceResetModal
          language={language}
          selectedName={selectedItem?.name}
          selectedHasAnalysis={Boolean(selectedItem?.analysis)}
          analyzedCount={items.filter((i) => Boolean(i.analysis)).length}
          hasConcept={Boolean(concept)}
          onClose={() => setShowResetModal(false)}
          onClearSelectedAnalysis={() => { void handleClearSelectedAnalysis(); }}
          onClearAllAnalysis={() => { void handleClearAllAnalysis(); }}
          onClearConcept={() => { void handleClearConceptDraft(); }}
        />
      )}

      {/* WKWebView-safe Delete Confirmation Modal */}
      {pendingDeleteId && (() => {
        const target = items.find((i) => i.id === pendingDeleteId);
        if (!target) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-rose-500/40 bg-slate-900 p-5 shadow-2xl">
              <h3 className="text-sm font-bold text-slate-100">
                {bn ? "রেফারেন্স ডিলিট নিশ্চিত করুন" : "Confirm Reference Delete"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">
                {bn
                  ? `"${target.name}" ফাইলটি তালিকা এবং প্রজেক্টের 09_references/ ফোল্ডার থেকেও স্থায়ীভাবে মুছে ফেলা হবে। আপনি কি নিশ্চিত?`
                  : `This will remove "${target.name}" from the Reference Library AND delete its file from 09_references/ on disk. Continue?`}
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(null)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                >
                  {bn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="button"
                  onClick={() => { void confirmDeletePending(); }}
                  className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                >
                  {bn ? "হ্যাঁ, ডিলিট করুন" : "Yes, Delete"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
