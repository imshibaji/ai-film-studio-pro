import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { usePersistedState } from "../hooks/usePersistedState";
import { createBlankProjectManifestJson } from "../utils/blankProject";
import { WorkspaceSplitHost } from "./workspace/WorkspaceSplitHost";
import { SafeFolderRenameModal } from "./workspace/SafeFolderRenameModal";
import Editor, { OnMount } from "@monaco-editor/react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  FolderPlus, FolderOpen, Folder, FileText, FileJson,
  FileCode2, Image as ImageIcon, Film, Music, File as FileIcon,
  ChevronRight, ChevronDown, Save, Download, Upload,
  CheckCircle2, AlertCircle, HardDrive, RefreshCw, ExternalLink,
  Terminal, Search, X, Copy, Check,
  ZoomIn, ZoomOut, RotateCcw, Columns2, PanelRight,
  WrapText, Map as MapIcon, ArrowRight, ArrowLeft, ListTree,
  Eye, Maximize2, Minimize2, Trash2,
} from "lucide-react";
import { Language } from "../types/studio";
import { renderMarkdownToHtml } from "../utils/markdown";
import { VsCodeQuickOpenModal } from "./VsCodeQuickOpenModal";
import { RecentProjectRef } from "./ProjectManagerModal";
import {
  ProjectTreeNode,
  createProjectWorkspace,
  getLocalMediaUrl,
  isTauriRuntime,
  listProjectTree,
  loadProjectManifest,
  openOrInitProjectFolder,
  openProjectFolder,
  pickProjectFolder,
  openSystemTerminal,
  readTextFile,
  saveProjectManifest,
  writeTextFile,
  deleteDiskPath,
} from "../utils/tauri";

import { ProjectWorkspaceViewProps, FOLDER_STRUCTURE, FileKind, TEXT_EXTS, IMAGE_EXTS, VIDEO_EXTS, AUDIO_EXTS, getFileKind, getMonacoLanguage, formatBytes, renderFileIcon, buildVirtualPreviewTree, collectAllDirPaths, filterTree, OpenEditorTab } from "./workspace/workspaceHelpers";
import { WorkspaceExplorer } from "./workspace/WorkspaceExplorer";
import { WorkspaceInspector } from "./workspace/WorkspaceInspector";
import { WorkspaceStatusBar } from "./workspace/WorkspaceStatusBar";
import { WorkspaceDeleteModal } from "./workspace/WorkspaceDeleteModal";
import { WorkspaceActivityBar } from "./workspace/WorkspaceActivityBar";
import { WorkspaceSetupDrawer } from "./workspace/WorkspaceSetupDrawer";
import { WorkspaceWelcomePane } from "./workspace/WorkspaceWelcomePane";
import { WorkspaceTitleBar } from "./workspace/WorkspaceTitleBar";

export const ProjectWorkspaceView: React.FC<ProjectWorkspaceViewProps> = ({
  language,
  activeProjectName,
  activeProjectPath,
  recentProjects,
  getManifestJson,
  onProjectActivated,
  onLog,
  onOpenTerminalDrawer,
}) => {
  const nativeMode = isTauriRuntime();
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [folderRenameOpen, setFolderRenameOpen] = useState(false);
  const [showSetupDrawer, setShowSetupDrawer] = useState(!nativeMode && !activeProjectPath);
  const [newName, setNewName] = useState("My AI Film Project");
  const [baseDir, setBaseDir] = useState("~/Movies/AI-Film-Studio");
  const [loadPath, setLoadPath] = useState(activeProjectPath || "");
  const [isDropActive, setIsDropActive] = useState(false);

  const [diskTree, setDiskTree] = useState<ProjectTreeNode[]>([]);
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [selectedFolder, setSelectedFolder] = useState<ProjectTreeNode | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [openTabs, setOpenTabs] = useState<OpenEditorTab[]>([]);
  const [activeTabPath, setActiveTabPath] = useState<string | null>(null);
  const [imageZoom, setImageZoom] = useState<number>(1);
  const [mdViewMode, setMdViewMode] = usePersistedState<"edit" | "split" | "preview">("afas_ide_md_mode_v1", "split");
  const [splitCompareEnabled, setSplitCompareEnabled] = usePersistedState<boolean>("afas_ide_split_on_v1", false);
  const [splitDirection, setSplitDirection] = usePersistedState<"horizontal" | "vertical">("afas_ide_split_dir_v1", "horizontal");
  const splitContainerRef = useRef<HTMLDivElement>(null);
  const [isDraggingSash, setIsDraggingSash] = useState(false);
  const [compareTabPath, setCompareTabPath] = useState<string | null>(null);
  // VS Code Workbench State (persisted in localStorage)
  const [leftSidebarWidth, setLeftSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem("afas_ide_left_w") || 256);
    return Number.isFinite(saved) ? Math.min(480, Math.max(180, saved)) : 256;
  });
  const [explorerOpen, setExplorerOpen] = usePersistedState<boolean>("afas_ide_explorer_open_v1", true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(
    () => localStorage.getItem("afas_ide_right_open") === "1"
  );
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem("afas_ide_right_w") || 320);
    return Number.isFinite(saved) ? Math.min(540, Math.max(220, saved)) : 320;
  });
  const [rightPanelTab, setRightPanelTab] = usePersistedState<"preview" | "outline">("afas_ide_right_tab_v1", "preview");
  const [splitPercent, setSplitPercent] = useState<number>(() => {
    const saved = Number(localStorage.getItem("afas_ide_split_pct") || 50);
    return Number.isFinite(saved) ? Math.min(80, Math.max(20, saved)) : 50;
  });
  const [tabGroupMap, setTabGroupMap] = useState<Record<string, "left" | "right">>({});
  const [rightActiveTabPath, setRightActiveTabPath] = useState<string | null>(null);
  const [focusedGroup, setFocusedGroup] = useState<"left" | "right">("left");
  const [wordWrapEnabled, setWordWrapEnabled] = useState(true);
  const [minimapEnabled, setMinimapEnabled] = useState(false);
  const [editorFontSize, setEditorFontSize] = useState(13);
  const [quickOpenVisible, setQuickOpenVisible] = useState(false);
  const [dragHoverGroup, setDragHoverGroup] = useState<"left" | "right" | null>(null);
  const workbenchRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; node: ProjectTreeNode } | null>(null);
  const [copied, setCopied] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveActiveTabRef = useRef<() => void>(() => {});

  const virtualData = useMemo(
    () => buildVirtualPreviewTree(getManifestJson()),
    [getManifestJson, activeProjectName]
  );

  const rawTree = nativeMode && activeProjectPath ? diskTree : virtualData.tree;
  const visibleTree = useMemo(
    () => filterTree(rawTree, searchQuery),
    [rawTree, searchQuery]
  );

  const refreshTree = useCallback(
    async (targetPath?: string) => {
      const p = targetPath ?? activeProjectPath;
      if (!nativeMode || !p) return;
      try {
        const tree = await listProjectTree(p);
        setDiskTree(tree);
        if (tree.length > 0 && expandedDirs.size === 0) {
          setExpandedDirs(new Set(tree.filter((n) => n.is_dir).map((n) => n.path)));
        }
        onLog("info", "Explorer", `Synced folder tree from ${p}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(msg);
        onLog("error", "Explorer", msg);
      }
    },
    [nativeMode, activeProjectPath, expandedDirs.size, onLog]
  );

  useEffect(() => {
    if (nativeMode && activeProjectPath) {
      refreshTree(activeProjectPath);
    } else if (!nativeMode && expandedDirs.size === 0) {
      setExpandedDirs(
        new Set(["virtual://01_concept", "virtual://02_story_storyboard", "virtual://08_scripts"])
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProjectPath, nativeMode]);

  const toggleDir = (node: ProjectTreeNode) => {
    setSelectedFolder(node);
    setActiveTabPath(null);
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(node.path)) next.delete(node.path);
      else next.add(node.path);
      return next;
    });
  };

  const openFileNode = async (node: ProjectTreeNode) => {
    if (node.is_dir) {
      toggleDir(node);
      return;
    }
    setSelectedFolder(null);
    setImageZoom(1);
    const existing = openTabs.find((t) => t.node.path === node.path);
    if (existing) {
      setActiveTabPath(node.path);
      return;
    }

    const kind = getFileKind(node.ext);
    const newTab: OpenEditorTab = {
      node,
      loading: kind === "text",
    };
    setOpenTabs((prev) => [...prev, newTab]);
    setActiveTabPath(node.path);

    if (kind === "text") {
      try {
        const content = node.path.startsWith("virtual://")
          ? virtualData.contents[node.rel_path] ?? ""
          : await readTextFile(node.path);
        setOpenTabs((prev) =>
          prev.map((t) =>
            t.node.path === node.path
              ? { ...t, content, originalContent: content, loading: false }
              : t
          )
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setOpenTabs((prev) =>
          prev.map((t) =>
            t.node.path === node.path ? { ...t, loading: false, error: msg } : t
          )
        );
      }
    }
  };

  const closeTab = (path: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const closedGroup = tabGroupMap[path] === "right" ? "right" : "left";
    setOpenTabs((prev) => {
      const next = prev.filter((t) => t.node.path !== path);
      if (closedGroup === "left" && activeTabPath === path) {
        const nextLeft = next.filter((t) => tabGroupMap[t.node.path] !== "right");
        setActiveTabPath(nextLeft.length > 0 ? nextLeft[nextLeft.length - 1].node.path : null);
      }
      if (closedGroup === "right") {
        const nextRight = next.filter((t) => tabGroupMap[t.node.path] === "right");
        if (nextRight.length === 0) {
          setCompareTabPath(null);
          setRightActiveTabPath(null);
          setSplitCompareEnabled(false);
          setFocusedGroup("left");
        } else if (compareTabPath === path || rightActiveTabPath === path) {
          const replacement = nextRight[nextRight.length - 1].node.path;
          setCompareTabPath(replacement);
          setRightActiveTabPath(replacement);
        }
      }
      return next;
    });
    setTabGroupMap((prev) => {
      if (!(path in prev)) return prev;
      const copy = { ...prev };
      delete copy[path];
      return copy;
    });
  };

  const updateTabContentByPath = (targetPath: string, value: string) => {
    setOpenTabs((prev) =>
      prev.map((t) => (t.node.path === targetPath ? { ...t, content: value } : t))
    );
  };

  const saveTabByPath = useCallback(async (targetPath: string) => {
    const tab = openTabs.find((t) => t.node.path === targetPath);
    if (!tab || tab.content === undefined) return;
    setErrorMsg(null);
    if (tab.node.path.startsWith("virtual://")) {
      setStatusMsg(
        "Preview mode: create a disk project in the Tauri desktop app to save edits directly to disk."
      );
      return;
    }
    try {
      await writeTextFile(tab.node.path, tab.content);
      setOpenTabs((prev) =>
        prev.map((t) =>
          t.node.path === tab.node.path ? { ...t, originalContent: t.content } : t
        )
      );
      setStatusMsg(`Saved ${tab.node.name}`);
      onLog("success", "Monaco", `Saved ${tab.node.rel_path}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLog("error", "Monaco", msg);
    }
  }, [openTabs, onLog]);

  useEffect(() => {
    localStorage.setItem("afas_ide_left_w", String(Math.round(leftSidebarWidth)));
  }, [leftSidebarWidth]);
  useEffect(() => {
    localStorage.setItem("afas_ide_right_w", String(Math.round(rightPanelWidth)));
  }, [rightPanelWidth]);
  useEffect(() => {
    localStorage.setItem("afas_ide_right_open", rightPanelOpen ? "1" : "0");
  }, [rightPanelOpen]);
  useEffect(() => {
    localStorage.setItem("afas_ide_split_pct", String(Math.round(splitPercent)));
  }, [splitPercent]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        setQuickOpenVisible((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const swapSplitPanes = () => {
    if (!activeTabPath || !compareTabPath) return;
    const a = activeTabPath;
    const b = compareTabPath;
    setActiveTabPath(b);
    setCompareTabPath(a);
    setRightActiveTabPath(a);
    setTabGroupMap((prev) => ({ ...prev, [a]: "right", [b]: "left" }));
  };

  const startDragResize = (kind: "left" | "split" | "right", e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const initLeft = leftSidebarWidth;
    const initRight = rightPanelWidth;
    const initSplit = splitPercent;
    const isVertSplit = kind === "split" && splitDirection === "vertical";
    setIsDraggingSash(true);
    document.body.style.userSelect = "none";
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      setIsDraggingSash(false);
    };
    const onMove = (mv: MouseEvent) => {
      const dx = mv.clientX - startX;
      if (kind === "left") {
        if (initLeft + dx < 90) {
          setExplorerOpen(false);
          onUp();
          return;
        }
        setLeftSidebarWidth(Math.min(520, Math.max(160, initLeft + dx)));
      } else if (kind === "right") {
        if (initRight - dx < 100) {
          setRightPanelOpen(false);
          onUp();
          return;
        }
        setRightPanelWidth(Math.min(560, Math.max(180, initRight - dx)));
      } else if (kind === "split") {
        const box = splitContainerRef.current || workbenchRef.current;
        if (!box) return;
        const rect = box.getBoundingClientRect();
        const pct = isVertSplit
          ? ((mv.clientY - rect.top) / Math.max(180, rect.height)) * 100
          : ((mv.clientX - rect.left) / Math.max(220, rect.width)) * 100;
        if (pct <= 10) {
          if (compareTabPath) setActiveTabPath(compareTabPath);
          setSplitCompareEnabled(false);
          setSplitPercent(50);
          onUp();
          return;
        }
        if (pct >= 90) {
          setSplitCompareEnabled(false);
          setSplitPercent(50);
          onUp();
          return;
        }
        setSplitPercent(Math.min(88, Math.max(12, pct)));
      }
    };
    document.body.style.cursor = isVertSplit ? "row-resize" : "col-resize";
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const moveTabToGroup = (path: string, target: "left" | "right") => {
    setTabGroupMap((prev) => ({ ...prev, [path]: target }));
    if (target === "right") {
      setSplitCompareEnabled(true);
      setRightActiveTabPath(path);
      setCompareTabPath(path);
      setFocusedGroup("right");
      if (activeTabPath === path) {
        const nextLeft = openTabs.find((t) => t.node.path !== path && (tabGroupMap[t.node.path] || "left") === "left");
        if (nextLeft) setActiveTabPath(nextLeft.node.path);
      }
    } else {
      setActiveTabPath(path);
      setFocusedGroup("left");
      if (rightActiveTabPath === path) {
        const nextRight = openTabs.find((t) => t.node.path !== path && tabGroupMap[t.node.path] === "right");
        setRightActiveTabPath(nextRight ? nextRight.node.path : null);
      }
    }
  };

  const openFileInGroup = async (node: ProjectTreeNode, group: "left" | "right") => {
    const prevLeft = activeTabPath;
    await openFileNode(node);
    if (group === "right") {
      setTabGroupMap((prev) => ({ ...prev, [node.path]: "right" }));
      setSplitCompareEnabled(true);
      setRightActiveTabPath(node.path);
      setCompareTabPath(node.path);
      setFocusedGroup("right");
      if (prevLeft && prevLeft !== node.path) setActiveTabPath(prevLeft);
    } else {
      setTabGroupMap((prev) => ({ ...prev, [node.path]: "left" }));
      setActiveTabPath(node.path);
      setFocusedGroup("left");
    }
  };

  const flattenFiles = (nodes: ProjectTreeNode[]): ProjectTreeNode[] => {
    const out: ProjectTreeNode[] = [];
    for (const n of nodes) {
      if (n.is_dir && n.children) out.push(...flattenFiles(n.children));
      else if (!n.is_dir) out.push(n);
    }
    return out;
  };

  const leftTabs = openTabs.filter((t) => (tabGroupMap[t.node.path] || "left") === "left");
  const rightTabs = openTabs.filter((t) => tabGroupMap[t.node.path] === "right");

  const compareTab = splitCompareEnabled
    ? rightTabs.find((t) => t.node.path === compareTabPath) || rightTabs[0] || null
    : null;

  const saveActiveTab = useCallback(async () => {
    const tab = openTabs.find((t) => t.node.path === activeTabPath);
    if (!tab || tab.content === undefined) return;
    setErrorMsg(null);
    if (tab.node.path.startsWith("virtual://")) {
      setStatusMsg(
        "Preview mode: create a disk project in the Tauri desktop app to save edits directly to disk."
      );
      return;
    }
    try {
      await writeTextFile(tab.node.path, tab.content);
      setOpenTabs((prev) =>
        prev.map((t) =>
          t.node.path === tab.node.path ? { ...t, originalContent: t.content } : t
        )
      );
      setStatusMsg(`Saved ${tab.node.name}`);
      onLog("success", "Monaco", `Saved ${tab.node.rel_path}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLog("error", "Monaco", msg);
    }
  }, [openTabs, activeTabPath, onLog]);

  useEffect(() => {
    saveActiveTabRef.current = () => {
      saveActiveTab();
    };
  }, [saveActiveTab]);

  const handleMonacoMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      saveActiveTabRef.current();
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      if (nativeMode) {
        const freshManifest = createBlankProjectManifestJson(newName.trim() || "Untitled Project");
        const info = await createProjectWorkspace(baseDir, newName, freshManifest);
        onProjectActivated(info.project_name, info.project_path, freshManifest);
        setLoadPath(info.project_path);
        setShowSetupDrawer(false);
        await refreshTree(info.project_path);
        setStatusMsg(
          `Created "${info.project_name}" with ${info.created_folders.length} folders at ${info.project_path}`
        );
        onLog("success", "Workspace", `Created project folder: ${info.project_path}`);
      } else {
        const cleanTitle = newName.trim() || "Untitled Project";
        onProjectActivated(cleanTitle, null, createBlankProjectManifestJson(cleanTitle));
        setShowSetupDrawer(false);
        setStatusMsg(
          "Project initialized in web preview. Use `npm run tauri:dev` for real disk folders."
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLog("error", "Workspace", msg);
    }
  };

  const handleSaveManifest = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    if (!activeProjectPath) {
      handleBackupJson();
      return;
    }
    try {
      const saved = await saveProjectManifest(activeProjectPath, getManifestJson());
      setStatusMsg(`Saved all project state to: ${saved}`);
      await refreshTree(activeProjectPath);
      onLog("success", "Workspace", `Saved manifest -> ${saved}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLog("error", "Workspace", msg);
    }
  };

  const handleLoadFromPath = async (targetPath: string) => {
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const rawJson = await loadProjectManifest(targetPath);
      const parsed = JSON.parse(rawJson);
      const name = parsed?.projectName || parsed?.audience?.productName || "Loaded Project";
      onProjectActivated(name, targetPath, rawJson);
      setLoadPath(targetPath);
      setShowSetupDrawer(false);
      await refreshTree(targetPath);
      setStatusMsg(`Loaded "${name}" from ${targetPath}`);
      onLog("success", "Workspace", `Loaded project "${name}"`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLog("error", "Workspace", msg);
    }
  };

  const handleBackupJson = () => {
    const slug =
      activeProjectName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "ai-studio-project";
    const blob = new Blob([getManifestJson()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-project.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(`Downloaded ${slug}-project.json`);
  };

  const importJsonFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const raw = String(reader.result || "");
        const parsed = JSON.parse(raw);
        const name =
          parsed?.projectName ||
          parsed?.audience?.productName ||
          file.name.replace(/\.json$/i, "");
        onProjectActivated(name, parsed?.projectPath || activeProjectPath, raw);
        setShowSetupDrawer(false);
        setStatusMsg(`Auto-loaded project "${name}"!`);
        setErrorMsg(null);
      } catch {
        setErrorMsg("Dropped file is not a valid project.json manifest.");
      }
    };
    reader.readAsText(file);
  };

  const handleOpenOrInitFolder = useCallback(
    async (targetPath: string) => {
      setErrorMsg(null);
      setStatusMsg(null);
      try {
        const folderName = targetPath.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || "Untitled Project";
        const blankManifest = createBlankProjectManifestJson(folderName, targetPath);
        const info = await openOrInitProjectFolder(targetPath, blankManifest);
        onProjectActivated(info.project_name, info.project_path, info.manifest_json);
        setLoadPath(info.project_path);
        setShowSetupDrawer(false);
        setOpenTabs([]);
        setActiveTabPath(null);
        setSelectedFolder(null);
        setExpandedDirs(new Set());
        await refreshTree(info.project_path);
        if (info.initialized) {
          setStatusMsg(
            language === "bn"
              ? `নতুন প্রজেক্ট তৈরি ও ওপেন হয়েছে: "${info.project_name}" (${info.created_folders.length}টি ফোল্ডার + project.json)`
              : `Initialized & opened new project "${info.project_name}" (${info.created_folders.length} folders + project.json) at ${info.project_path}`
          );
          onLog("success", "Workspace", `Initialized project folder: ${info.project_path}`);
        } else {
          setStatusMsg(
            language === "bn"
              ? `বিদ্যমান প্রজেক্ট লোড হয়েছে: "${info.project_name}"`
              : `Loaded existing project "${info.project_name}" from ${info.project_path}`
          );
          onLog("success", "Workspace", `Opened existing project: ${info.project_path}`);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(msg);
        onLog("error", "Workspace", msg);
      }
    },
    [onProjectActivated, refreshTree, onLog, language]
  );

  const handlePickFolder = useCallback(async () => {
    setErrorMsg(null);
    setShowSetupDrawer(false);
    if (!nativeMode) {
      setShowSetupDrawer(true);
      setStatusMsg(
        language === "bn"
          ? "ডাইরেক্ট ফোল্ডার পিকার শুধু Tauri ডেস্কটপ অ্যাপে (`npm run tauri:dev`) কাজ করে। নিচ থেকে JSON ইম্পোর্ট করুন।"
          : "Native folder picker requires the Tauri desktop app (`npm run tauri:dev`). Use Import project.json below."
      );
      return;
    }
    try {
      const selected = await pickProjectFolder();
      if (selected) {
        await handleOpenOrInitFolder(selected);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLog("error", "Workspace", msg);
    }
  }, [nativeMode, handleOpenOrInitFolder, onLog, language]);

  const handleNewProject = useCallback(async () => {
    setErrorMsg(null);
    setShowSetupDrawer(false);
    if (!nativeMode) {
      setShowSetupDrawer(true);
      return;
    }
    try {
      const selected = await pickProjectFolder();
      if (selected) {
        await handleOpenOrInitFolder(selected);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(msg);
      onLog("error", "Workspace", msg);
    }
  }, [nativeMode, handleOpenOrInitFolder, onLog]);

  // Listen to Tauri v2 native Drag & Drop events (returns real filesystem folder paths)
  useEffect(() => {
    if (!nativeMode) return;
    let unlisten: (() => void) | undefined;
    try {
      getCurrentWebview()
        .onDragDropEvent((event) => {
          const payload = event.payload;
          if (payload.type === "enter" || payload.type === "over") {
            setIsDropActive(true);
          } else if (payload.type === "leave") {
            setIsDropActive(false);
          } else if (payload.type === "drop") {
            setIsDropActive(false);
            const droppedPath = payload.paths?.[0];
            if (droppedPath) {
              void handleOpenOrInitFolder(droppedPath);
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
  }, [nativeMode, handleOpenOrInitFolder]);

  const handleDropProject = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDropActive(false);
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    const jsonFile = Array.from(files).find((f) => f.name.toLowerCase().endsWith(".json"));
    if (jsonFile) importJsonFile(jsonFile);
  };

  const activeTab = leftTabs.find((t) => t.node.path === activeTabPath) || leftTabs[0] || null;

  useEffect(() => {
    if (!contextMenu) return;
    const close = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [contextMenu]);

  const [pendingDeleteNode, setPendingDeleteNode] = useState<ProjectTreeNode | null>(null);
  const [deletingNode, setDeletingNode] = useState(false);

  const handleDeleteNode = async (node: ProjectTreeNode) => {
    setContextMenu(null);
    if (!nativeMode || node.path.startsWith("virtual://")) {
      onLog("warn", "Project", "Open a real disk folder in Tauri to delete files.");
      return;
    }
    setPendingDeleteNode(node);
  };

  const confirmDeleteNode = async () => {
    const node = pendingDeleteNode;
    if (!node) return;
    setDeletingNode(true);
    try {
      await deleteDiskPath(node.path);
      const matchDel = (p: string) => p === node.path || p.startsWith(node.path + "/");
      setOpenTabs((prev) => prev.filter((t) => !matchDel(t.node.path)));
      if (activeTabPath && matchDel(activeTabPath)) setActiveTabPath(null);
      if (selectedFolder && matchDel(selectedFolder.path)) setSelectedFolder(null);
      onLog("success", "Project", `Deleted ${node.rel_path}`);
      setPendingDeleteNode(null);
      if (activeProjectPath) await refreshTree(activeProjectPath);
    } catch (e) {
      onLog("error", "Project", `Delete failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setDeletingNode(false);
    }
  };

  const handleResetProjectStructure = async () => {
    if (!nativeMode || !activeProjectPath) {
      onLog("warn", "Project", "Open a real disk folder first.");
      return;
    }
    try {
      await handleOpenOrInitFolder(activeProjectPath);
      onLog("success", "Project", "Project folder structure verified & reset (missing folders recreated).");
    } catch (e) {
      onLog("error", "Project", `Reset failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const renderTreeNodes = (nodes: ProjectTreeNode[], depth = 0) => {
    return nodes.map((node) => {
      const isExpanded = expandedDirs.has(node.path) || searchQuery.trim().length > 0;
      const isSelected = activeTabPath === node.path || selectedFolder?.path === node.path;
      return (
        <div key={node.path}>
          <button
            type="button"
            data-selected={isSelected ? "true" : "false"}
            draggable={!node.is_dir}
            onDragStart={(e) => {
              if (!node.is_dir) {
                e.dataTransfer.setData("application/x-afas-file", JSON.stringify(node));
                e.dataTransfer.effectAllowed = "copyMove";
              }
            }}
            onClick={(e) => { if (node.is_dir) { toggleDir(node); return; } const target = e.shiftKey || e.altKey ? "right" : focusedGroup; void openFileInGroup(node, target); }}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({ x: e.clientX, y: e.clientY, node });
            }}
            className="vscode-tree-item flex w-full items-center gap-1.5 py-[5px] pr-2 text-left transition"
            style={{ paddingLeft: `${10 + depth * 12}px` }}
          >
            {node.is_dir ? (
              isExpanded ? (
                <ChevronDown className="h-3 w-3 shrink-0" style={{ color: "#9ca3af" }} />
              ) : (
                <ChevronRight className="h-3 w-3 shrink-0" style={{ color: "#9ca3af" }} />
              )
            ) : (
              <span className="inline-block w-3 shrink-0" />
            )}
            {renderFileIcon(node, isExpanded)}
            <span className="truncate font-mono text-[12px]">{node.name}</span>
          </button>
          {node.is_dir && isExpanded && node.children.length > 0 && (
            <div>{renderTreeNodes(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  };

  const wrapperClass = isFullscreen
    ? "vscode-workbench keep-dark-surface fixed inset-0 z-50 flex h-screen w-screen flex-col overflow-hidden"
    : "vscode-workbench keep-dark-surface flex h-full min-h-0 w-full flex-col overflow-hidden";

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDropActive(true);
      }}
      onDragLeave={() => setIsDropActive(false)}
      onDrop={handleDropProject}
      className={wrapperClass}
      style={{ backgroundColor: "#1e1e1e", color: "#cccccc" }}
    >
      <WorkspaceTitleBar onOpenTerminalDrawer={onOpenTerminalDrawer} activeProjectName={activeProjectName} activeProjectPath={activeProjectPath} handleNewProject={handleNewProject} handlePickFolder={handlePickFolder} handleSaveManifest={handleSaveManifest} isDropActive={isDropActive} isFullscreen={isFullscreen} language={language} setErrorMsg={setErrorMsg} setIsFullscreen={setIsFullscreen} onOpenFolderRename={() => setFolderRenameOpen(true)} setShowSetupDrawer={setShowSetupDrawer} />
      {/* Status / Error Inline Toast inside Workbench */}
      {statusMsg && (
        <div
          className="flex items-center gap-2 border-b px-3 py-1.5 text-xs"
          style={{
            backgroundColor: "#064e3b",
            borderColor: "#065f46",
            color: "#d1fae5",
          }}
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 truncate">{statusMsg}</span>
          <button type="button" onClick={() => setStatusMsg(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          className="flex items-center gap-2 border-b px-3 py-1.5 text-xs"
          style={{
            backgroundColor: "#7f1d1d",
            borderColor: "#991b1b",
            color: "#fecaca",
          }}
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span className="flex-1 truncate">{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible New / Open Project Panel (integrated inside workbench) */}
      <WorkspaceSetupDrawer activeProjectPath={activeProjectPath} baseDir={baseDir} fileInputRef={fileInputRef} handleBackupJson={handleBackupJson} handleCreate={handleCreate} handleLoadFromPath={handleLoadFromPath} handleOpenOrInitFolder={handleOpenOrInitFolder} importJsonFile={importJsonFile} loadPath={loadPath} newName={newName} recentProjects={recentProjects} setBaseDir={setBaseDir} setLoadPath={setLoadPath} setNewName={setNewName} setShowSetupDrawer={setShowSetupDrawer} showSetupDrawer={showSetupDrawer} />

      {/* Main Split Workbench Area (Full Height) */}
      <div ref={workbenchRef} className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceActivityBar activeTabPath={activeTabPath} compareTabPath={compareTabPath} explorerOpen={explorerOpen} openTabs={openTabs} rightPanelOpen={rightPanelOpen} setCompareTabPath={setCompareTabPath} setExplorerOpen={setExplorerOpen} setQuickOpenVisible={setQuickOpenVisible} setRightPanelOpen={setRightPanelOpen} setSplitCompareEnabled={setSplitCompareEnabled} splitCompareEnabled={splitCompareEnabled} />
        <WorkspaceExplorer explorerOpen={explorerOpen} handleResetProjectStructure={handleResetProjectStructure} language={language} leftSidebarWidth={leftSidebarWidth} rawTree={rawTree} refreshTree={refreshTree} renderTreeNodes={renderTreeNodes} searchQuery={searchQuery} setExpandedDirs={setExpandedDirs} setSearchQuery={setSearchQuery} visibleTree={visibleTree} />
        {/* Resizable Sash: Left Sidebar <-> Editor */}
        {explorerOpen && (
          <div
            role="separator"
            aria-orientation="vertical"
            onMouseDown={(e) => startDragResize("left", e)}
            className="w-1 shrink-0 cursor-col-resize bg-[#2b2b2b] transition hover:bg-teal-500"
            title="Drag to resize Explorer"
          />
        )}

        {/* Center Editor Area (Symmetrical VS Code Editor Groups) */}
        <div
          className="flex min-w-0 flex-1 flex-col"
          style={{ backgroundColor: "#1e1e1e" }}
        >
          {activeTab || compareTab || splitCompareEnabled ? (
            <WorkspaceSplitHost
              splitContainerRef={splitContainerRef}
              splitDirection={splitDirection}
              splitCompareEnabled={splitCompareEnabled}
              splitPercent={splitPercent}
              isDraggingSash={isDraggingSash}
              openTabs={openTabs}
              leftTabs={leftTabs}
              rightTabs={rightTabs}
              activeTab={activeTab}
              compareTab={compareTab}
              compareTabPath={compareTabPath}
              focusedGroup={focusedGroup}
              dragHoverGroup={dragHoverGroup}
              language={language}
              editorFontSize={editorFontSize}
              minimapEnabled={minimapEnabled}
              wordWrapEnabled={wordWrapEnabled}
              mdViewMode={mdViewMode}
              setFocusedGroup={setFocusedGroup}
              setActiveTabPath={setActiveTabPath}
              setRightActiveTabPath={setRightActiveTabPath}
              setCompareTabPath={setCompareTabPath}
              setSplitCompareEnabled={setSplitCompareEnabled}
              setSplitDirection={setSplitDirection}
              setTabGroupMap={setTabGroupMap}
              setDragHoverGroup={setDragHoverGroup}
              setMdViewMode={setMdViewMode}
              closeTab={closeTab}
              saveTabByPath={saveTabByPath}
              updateTabContentByPath={updateTabContentByPath}
              moveTabToGroup={moveTabToGroup}
              openFileInGroup={openFileInGroup}
              startDragResize={startDragResize}
              swapSplitPanes={swapSplitPanes}
              handleMonacoMount={handleMonacoMount}
            />
          ) : selectedFolder ? (
            <div className="flex-1 overflow-y-auto p-6">
              <div
                className="mb-4 flex items-center gap-2 border-b pb-3"
                style={{ borderColor: "#2b2b2b" }}
              >
                <FolderOpen className="h-5 w-5" style={{ color: "#2dd4bf" }} />
                <div>
                  <h3 className="font-mono text-sm font-bold" style={{ color: "#f3f4f6" }}>
                    {selectedFolder.rel_path}/
                  </h3>
                  <p className="text-[11px]" style={{ color: "#9ca3af" }}>
                    {selectedFolder.children.length} item(s)
                  </p>
                </div>
              </div>
              {selectedFolder.children.length === 0 ? (
                <p className="text-xs" style={{ color: "#9ca3af" }}>
                  Folder is empty.
                </p>
              ) : (
            <WorkspaceWelcomePane openFileNode={openFileNode} selectedFolder={selectedFolder} />
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-4 text-center">
              <FolderOpen className="h-14 w-14" style={{ color: "#4b5563" }} />
              <p className="text-sm font-semibold" style={{ color: "#e5e7eb" }}>
                {language === "bn"
                  ? "বাম দিকের Explorer থেকে যেকোনো ফাইল বা ফোল্ডার ওপেন করুন"
                  : "Select any file or folder from the Explorer on the left"}
              </p>
              <p className="text-xs" style={{ color: "#9ca3af" }}>
                {language === "bn"
                  ? "যেকোনো ফোল্ডার ড্র্যাগ অ্যান্ড ড্রপ করে এখানে ছাড়ুন — প্রজেক্ট থাকলে ওপেন হবে, না থাকলে নতুন তৈরি হবে"
                  : "Drag & drop any folder here to open an existing project or initialize a new studio workspace"}
              </p>
              <button
                type="button"
                onClick={() => {
                  void handlePickFolder();
                }}
                className="mt-1 inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-bold transition hover:brightness-110"
                style={{
                  backgroundColor: "#0d9488",
                  borderColor: "#14b8a6",
                  color: "#ffffff",
                }}
              >
                <FolderOpen className="h-4 w-4" />
                {language === "bn" ? "প্রজেক্ট ফোল্ডার ওপেন করুন" : "Open Project Folder"}
              </button>
              <p className="text-[11px]" style={{ color: "#6b7280" }}>
                Powered by Monaco Editor (VS Code) · Text / JSON / Code · Images · Video · Audio · PDF
              </p>
            </div>
          )}
        </div>

        <WorkspaceInspector activeTab={activeTab} rightPanelOpen={rightPanelOpen} rightPanelTab={rightPanelTab} rightPanelWidth={rightPanelWidth} setRightPanelOpen={setRightPanelOpen} setRightPanelTab={setRightPanelTab} startDragResize={startDragResize} />
      </div>
      <SafeFolderRenameModal open={folderRenameOpen} onClose={() => setFolderRenameOpen(false)} language={language} activeProjectPath={activeProjectPath ?? undefined} onCompleted={() => { if (activeProjectPath) void refreshTree(activeProjectPath); }} />
      <WorkspaceStatusBar onLog={onLog} activeProjectName={activeProjectName} activeTab={activeTab} contextMenu={contextMenu} flattenFiles={flattenFiles} focusedGroup={focusedGroup} handleDeleteNode={handleDeleteNode} language={language} openFileInGroup={openFileInGroup} openFileNode={openFileNode} quickOpenVisible={quickOpenVisible} rawTree={rawTree} rightPanelOpen={rightPanelOpen} setContextMenu={setContextMenu} setQuickOpenVisible={setQuickOpenVisible} setRightPanelOpen={setRightPanelOpen} wordWrapEnabled={wordWrapEnabled} />
      <WorkspaceDeleteModal node={pendingDeleteNode} language={language} deleting={deletingNode} onCancel={() => setPendingDeleteNode(null)} onConfirm={() => void confirmDeleteNode()} />
    </div>
  );
};
