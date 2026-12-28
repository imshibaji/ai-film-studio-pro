import React, { useEffect, useMemo, useRef, useState, useCallback } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  FolderPlus,
  FolderOpen,
  Folder,
  FileText,
  FileJson,
  FileCode2,
  Image as ImageIcon,
  Film,
  Music,
  File as FileIcon,
  ChevronRight,
  ChevronDown,
  Save,
  Download,
  Upload,
  CheckCircle2,
  AlertCircle,
  HardDrive,
  RefreshCw,
  ExternalLink,
  Terminal,
  Search,
  X,
  Copy,
  Check,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Columns2,
  PanelRight,
  WrapText,
  Map as MapIcon,
  ArrowRight,
  ArrowLeft,
  ListTree,
  Eye,
  Maximize2,
  Minimize2,
  Trash2,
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

interface ProjectWorkspaceViewProps {
  language: Language;
  activeProjectName: string;
  activeProjectPath: string | null;
  recentProjects: RecentProjectRef[];
  getManifestJson: () => string;
  onProjectActivated: (name: string, path: string | null, loadedManifestJson?: string) => void;
  onLog: (level: "info" | "success" | "warn" | "error", source: string, message: string) => void;
  onOpenTerminalDrawer: () => void;
}

const FOLDER_STRUCTURE = [
  "01_concept",
  "02_story_storyboard",
  "03_images/characters",
  "03_images/backgrounds",
  "03_images/keyframes",
  "03_images/props",
  "04_audio/voiceover",
  "04_audio/music",
  "04_audio/sfx",
  "05_video_clips/raw_clips",
  "05_video_clips/end_frames",
  "06_storybook_flipbook/storybook_pdf",
  "06_storybook_flipbook/flipbook_pages",
  "07_exports/subtitles",
  "07_exports/renders",
  "08_scripts",
];

type FileKind = "text" | "image" | "video" | "audio" | "pdf" | "binary";

const TEXT_EXTS = new Set([
  "json", "txt", "md", "sh", "bash", "zsh", "js", "jsx", "ts", "tsx", "css",
  "html", "xml", "yaml", "yml", "toml", "ini", "env", "csv", "log", "py", "rs",
  "sql", "srt", "vtt", "ass", "cfg", "conf",
]);
const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp", "avif", "ico"]);
const VIDEO_EXTS = new Set(["mp4", "mov", "webm", "mkv", "m4v", "avi"]);
const AUDIO_EXTS = new Set(["mp3", "wav", "ogg", "m4a", "flac", "aac"]);

function getFileKind(ext: string): FileKind {
  const e = ext.toLowerCase();
  if (IMAGE_EXTS.has(e)) return "image";
  if (VIDEO_EXTS.has(e)) return "video";
  if (AUDIO_EXTS.has(e)) return "audio";
  if (e === "pdf") return "pdf";
  if (TEXT_EXTS.has(e) || e === "") return "text";
  return "binary";
}

function getMonacoLanguage(ext: string): string {
  switch (ext.toLowerCase()) {
    case "json":
      return "json";
    case "js":
    case "jsx":
      return "javascript";
    case "ts":
    case "tsx":
      return "typescript";
    case "py":
      return "python";
    case "rs":
      return "rust";
    case "sh":
    case "bash":
    case "zsh":
      return "shell";
    case "md":
      return "markdown";
    case "html":
      return "html";
    case "css":
      return "css";
    case "xml":
      return "xml";
    case "yaml":
    case "yml":
      return "yaml";
    case "toml":
    case "ini":
    case "cfg":
    case "conf":
      return "ini";
    case "sql":
      return "sql";
    default:
      return "plaintext";
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderFileIcon(node: ProjectTreeNode, isOpen = false) {
  if (node.is_dir) {
    return isOpen ? (
      <FolderOpen className="h-3.5 w-3.5 shrink-0" style={{ color: "#2dd4bf" }} />
    ) : (
      <Folder className="h-3.5 w-3.5 shrink-0" style={{ color: "#fbbf24" }} />
    );
  }
  const e = node.ext.toLowerCase();
  if (e === "json") return <FileJson className="h-3.5 w-3.5 shrink-0" style={{ color: "#fcd34d" }} />;
  if (IMAGE_EXTS.has(e)) return <ImageIcon className="h-3.5 w-3.5 shrink-0" style={{ color: "#34d399" }} />;
  if (VIDEO_EXTS.has(e)) return <Film className="h-3.5 w-3.5 shrink-0" style={{ color: "#c084fc" }} />;
  if (AUDIO_EXTS.has(e)) return <Music className="h-3.5 w-3.5 shrink-0" style={{ color: "#f472b6" }} />;
  if (e === "pdf") return <FileText className="h-3.5 w-3.5 shrink-0" style={{ color: "#fb7185" }} />;
  if (["sh", "js", "jsx", "ts", "tsx", "py", "rs", "html", "css"].includes(e)) {
    return <FileCode2 className="h-3.5 w-3.5 shrink-0" style={{ color: "#38bdf8" }} />;
  }
  if (TEXT_EXTS.has(e)) return <FileText className="h-3.5 w-3.5 shrink-0" style={{ color: "#cbd5e1" }} />;
  return <FileIcon className="h-3.5 w-3.5 shrink-0" style={{ color: "#94a3b8" }} />;
}

function buildVirtualPreviewTree(manifestJson: string): {
  tree: ProjectTreeNode[];
  contents: Record<string, string>;
} {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(manifestJson);
  } catch {
    parsed = {};
  }
  const contents: Record<string, string> = {
    "project.json": JSON.stringify(parsed, null, 2),
    "01_concept/film_concept.json": JSON.stringify(parsed.audience || {}, null, 2),
    "02_story_storyboard/shots_dialogue.json": JSON.stringify(parsed.storyScenes || [], null, 2),
    "03_images/image_assets.json": JSON.stringify(parsed.adAssets || [], null, 2),
    "06_storybook_flipbook/storybook_scenes.json": JSON.stringify(parsed.cartoonScenes || [], null, 2),
    "06_storybook_flipbook/flipbook_pages.json": JSON.stringify(parsed.comicPanels || [], null, 2),
    "08_scripts/README.md":
      "# Scripts Folder\nDrop your FFmpeg assembly scripts (`assemble_film.sh`) or Python automation scripts here.\n",
  };

  const makeFile = (rel: string): ProjectTreeNode => {
    const name = rel.split("/").pop() || rel;
    const ext = name.includes(".") ? name.split(".").pop() || "" : "";
    const text = contents[rel] || "";
    return {
      name,
      path: `virtual://${rel}`,
      rel_path: rel,
      is_dir: false,
      size_bytes: text.length,
      ext,
      children: [],
    };
  };

  const tree: ProjectTreeNode[] = [
    {
      name: "01_concept",
      path: "virtual://01_concept",
      rel_path: "01_concept",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [makeFile("01_concept/film_concept.json")],
    },
    {
      name: "02_story_storyboard",
      path: "virtual://02_story_storyboard",
      rel_path: "02_story_storyboard",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [makeFile("02_story_storyboard/shots_dialogue.json")],
    },
    {
      name: "03_images",
      path: "virtual://03_images",
      rel_path: "03_images",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [
        { name: "characters", path: "virtual://03_images/characters", rel_path: "03_images/characters", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "backgrounds", path: "virtual://03_images/backgrounds", rel_path: "03_images/backgrounds", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "keyframes", path: "virtual://03_images/keyframes", rel_path: "03_images/keyframes", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "props", path: "virtual://03_images/props", rel_path: "03_images/props", is_dir: true, size_bytes: 0, ext: "", children: [] },
        makeFile("03_images/image_assets.json"),
      ],
    },
    {
      name: "04_audio",
      path: "virtual://04_audio",
      rel_path: "04_audio",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [
        { name: "voiceover", path: "virtual://04_audio/voiceover", rel_path: "04_audio/voiceover", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "music", path: "virtual://04_audio/music", rel_path: "04_audio/music", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "sfx", path: "virtual://04_audio/sfx", rel_path: "04_audio/sfx", is_dir: true, size_bytes: 0, ext: "", children: [] },
      ],
    },
    {
      name: "05_video_clips",
      path: "virtual://05_video_clips",
      rel_path: "05_video_clips",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [
        { name: "raw_clips", path: "virtual://05_video_clips/raw_clips", rel_path: "05_video_clips/raw_clips", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "end_frames", path: "virtual://05_video_clips/end_frames", rel_path: "05_video_clips/end_frames", is_dir: true, size_bytes: 0, ext: "", children: [] },
      ],
    },
    {
      name: "06_storybook_flipbook",
      path: "virtual://06_storybook_flipbook",
      rel_path: "06_storybook_flipbook",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [
        { name: "storybook_pdf", path: "virtual://06_storybook_flipbook/storybook_pdf", rel_path: "06_storybook_flipbook/storybook_pdf", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "flipbook_pages", path: "virtual://06_storybook_flipbook/flipbook_pages", rel_path: "06_storybook_flipbook/flipbook_pages", is_dir: true, size_bytes: 0, ext: "", children: [] },
        makeFile("06_storybook_flipbook/storybook_scenes.json"),
        makeFile("06_storybook_flipbook/flipbook_pages.json"),
      ],
    },
    {
      name: "07_exports",
      path: "virtual://07_exports",
      rel_path: "07_exports",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [
        { name: "subtitles", path: "virtual://07_exports/subtitles", rel_path: "07_exports/subtitles", is_dir: true, size_bytes: 0, ext: "", children: [] },
        { name: "renders", path: "virtual://07_exports/renders", rel_path: "07_exports/renders", is_dir: true, size_bytes: 0, ext: "", children: [] },
      ],
    },
    {
      name: "08_scripts",
      path: "virtual://08_scripts",
      rel_path: "08_scripts",
      is_dir: true,
      size_bytes: 0,
      ext: "",
      children: [makeFile("08_scripts/README.md")],
    },
    makeFile("project.json"),
  ];

  return { tree, contents };
}

function collectAllDirPaths(nodes: ProjectTreeNode[]): string[] {
  const out: string[] = [];
  for (const n of nodes) {
    if (n.is_dir) {
      out.push(n.path);
      out.push(...collectAllDirPaths(n.children));
    }
  }
  return out;
}

function filterTree(nodes: ProjectTreeNode[], query: string): ProjectTreeNode[] {
  if (!query.trim()) return nodes;
  const q = query.trim().toLowerCase();
  const res: ProjectTreeNode[] = [];
  for (const n of nodes) {
    if (n.is_dir) {
      const filteredChildren = filterTree(n.children, q);
      if (n.name.toLowerCase().includes(q) || filteredChildren.length > 0) {
        res.push({ ...n, children: filteredChildren });
      }
    } else if (n.name.toLowerCase().includes(q) || n.rel_path.toLowerCase().includes(q)) {
      res.push(n);
    }
  }
  return res;
}

interface OpenEditorTab {
  node: ProjectTreeNode;
  content?: string;
  originalContent?: string;
  loading?: boolean;
  error?: string;
}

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
  const [showSetupDrawer, setShowSetupDrawer] = useState(!activeProjectPath);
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
  const [mdViewMode, setMdViewMode] = useState<"edit" | "split" | "preview">("split");
  const [splitCompareEnabled, setSplitCompareEnabled] = useState(false);
  const [compareTabPath, setCompareTabPath] = useState<string | null>(null);
  // VS Code Workbench State (persisted in localStorage)
  const [leftSidebarWidth, setLeftSidebarWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem("afas_ide_left_w") || 256);
    return Number.isFinite(saved) ? Math.min(480, Math.max(180, saved)) : 256;
  });
  const [explorerOpen, setExplorerOpen] = useState<boolean>(true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(
    () => localStorage.getItem("afas_ide_right_open") === "1"
  );
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem("afas_ide_right_w") || 320);
    return Number.isFinite(saved) ? Math.min(540, Math.max(220, saved)) : 320;
  });
  const [rightPanelTab, setRightPanelTab] = useState<"preview" | "outline">("preview");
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
    setOpenTabs((prev) => {
      const next = prev.filter((t) => t.node.path !== path);
      if (activeTabPath === path) {
        setActiveTabPath(next.length > 0 ? next[next.length - 1].node.path : null);
      }
      return next;
    });
  };

  const updateActiveTabContent = (value: string) => {
    if (!activeTabPath) return;
    setOpenTabs((prev) =>
      prev.map((t) => (t.node.path === activeTabPath ? { ...t, content: value } : t))
    );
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

  const startDragResize = (kind: "left" | "split" | "right", e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const initLeft = leftSidebarWidth;
    const initRight = rightPanelWidth;
    const initSplit = splitPercent;
    const onMove = (mv: MouseEvent) => {
      const dx = mv.clientX - startX;
      if (kind === "left") {
        setLeftSidebarWidth(Math.min(480, Math.max(180, initLeft + dx)));
      } else if (kind === "right") {
        setRightPanelWidth(Math.min(540, Math.max(220, initRight - dx)));
      } else if (kind === "split" && workbenchRef.current) {
        const totalCenterW = Math.max(
          300,
          workbenchRef.current.clientWidth - leftSidebarWidth - (rightPanelOpen ? rightPanelWidth : 0)
        );
        const pct = initSplit + (dx / totalCenterW) * 100;
        setSplitPercent(Math.min(80, Math.max(20, pct)));
      }
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.cursor = "";
    };
    document.body.style.cursor = "col-resize";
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
    await openFileNode(node);
    if (group === "right") {
      setTabGroupMap((prev) => ({ ...prev, [node.path]: "right" }));
      setSplitCompareEnabled(true);
      setRightActiveTabPath(node.path);
      setCompareTabPath(node.path);
      setFocusedGroup("right");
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
    ? openTabs.find((t) => t.node.path === compareTabPath) ||
      openTabs.find((t) => t.node.path !== activeTabPath) ||
      null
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
        const info = await createProjectWorkspace(baseDir, newName, getManifestJson());
        onProjectActivated(info.project_name, info.project_path);
        setLoadPath(info.project_path);
        setShowSetupDrawer(false);
        await refreshTree(info.project_path);
        setStatusMsg(
          `Created "${info.project_name}" with ${info.created_folders.length} folders at ${info.project_path}`
        );
        onLog("success", "Workspace", `Created project folder: ${info.project_path}`);
      } else {
        onProjectActivated(newName.trim() || "Untitled Project", null);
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
        const info = await openOrInitProjectFolder(targetPath, getManifestJson());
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
    [getManifestJson, onProjectActivated, refreshTree, onLog, language]
  );

  const handlePickFolder = useCallback(async () => {
    setErrorMsg(null);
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

  const activeTab = openTabs.find((t) => t.node.path === activeTabPath) || null;
  const activeKind = activeTab ? getFileKind(activeTab.node.ext) : null;
  const activeMediaUrl =
    activeTab && !activeTab.node.path.startsWith("virtual://")
      ? getLocalMediaUrl(activeTab.node.path)
      : "";
  const isDirty = activeTab ? activeTab.content !== activeTab.originalContent : false;

  const copyActiveContent = () => {
    if (!activeTab?.content) return;
    navigator.clipboard.writeText(activeTab.content).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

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

  const handleDeleteNode = async (node: ProjectTreeNode) => {
    setContextMenu(null);
    if (!nativeMode || node.path.startsWith("virtual://")) {
      onLog("warn", "Project", "Open a real disk folder in Tauri to delete files.");
      return;
    }
    const label = node.is_dir ? "folder and all its contents" : "file";
    const ok = window.confirm(
      language === "bn"
        ? `আপনি কি নিশ্চিত যে "${node.name}" ${node.is_dir ? "ফোল্ডারটি" : "ফাইলটি"} ডিস্ক থেকে মুছে ফেলবেন?`
        : `Delete ${label} "${node.name}" from disk?`
    );
    if (!ok) return;
    try {
      await deleteDiskPath(node.path);
      setOpenTabs((prev) => prev.filter((t) => !t.node.path.startsWith(node.path)));
      if (activeTabPath && activeTabPath.startsWith(node.path)) {
        setActiveTabPath(null);
      }
      if (selectedFolder && selectedFolder.path.startsWith(node.path)) {
        setSelectedFolder(null);
      }
      onLog("success", "Project", `Deleted ${node.rel_path}`);
      if (activeProjectPath) await refreshTree(activeProjectPath);
    } catch (e) {
      onLog("error", "Project", `Delete failed: ${e instanceof Error ? e.message : String(e)}`);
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
            onClick={() => (node.is_dir ? toggleDir(node) : openFileInGroup(node, focusedGroup))}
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
      {/* Integrated VS Code Title / Action Bar */}
      <div
        className="vscode-titlebar flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5"
        style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <HardDrive className="h-4 w-4 shrink-0" style={{ color: "#2dd4bf" }} />
          <span className="truncate text-xs font-semibold" style={{ color: "#f3f4f6" }}>
            {activeProjectName}
          </span>
          <span
            className="hidden truncate font-mono text-[10.5px] md:inline"
            style={{ color: "#9ca3af" }}
          >
            {activeProjectPath || (language === "bn" ? "ওয়েব প্রিভিউ মোড" : "Preview Mode")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              void handlePickFolder();
            }}
            className="inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition"
            style={{
              backgroundColor: "#0f766e",
              borderColor: "#14b8a6",
              color: "#ffffff",
            }}
            title={
              language === "bn"
                ? "কম্পিউটার থেকে সরাসরি প্রজেক্ট ফোল্ডার ওপেন করুন (বা ড্র্যাগ অ্যান্ড ড্রপ করুন)"
                : "Open or initialize a project folder directly from disk (or drag & drop)"
            }
          >
            <FolderOpen className="h-3.5 w-3.5" />
            {language === "bn" ? "ফোল্ডার ওপেন" : "Open Folder"}
          </button>
          <button
            type="button"
            onClick={() => setShowSetupDrawer((s) => !s)}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition"
            style={{ backgroundColor: "#0d9488", color: "#ffffff" }}
          >
            <FolderPlus className="h-3.5 w-3.5" />
            {language === "bn" ? "নতুন / ওপেন" : "New / Open"}
          </button>
          <button
            type="button"
            onClick={handleSaveManifest}
            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition"
            style={{ backgroundColor: "#059669", color: "#ffffff" }}
          >
            <Save className="h-3.5 w-3.5" />
            {language === "bn" ? "সেভ স্টেট" : "Save State"}
          </button>
          {activeProjectPath && (
            <button
              type="button"
              onClick={() =>
                openProjectFolder(activeProjectPath).catch((e) => setErrorMsg(String(e)))
              }
              className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium"
              style={{
                backgroundColor: "#2d2d30",
                borderColor: "#3c3c3c",
                color: "#5eead4",
              }}
            >
              <ExternalLink className="h-3 w-3" />
              Finder
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              openSystemTerminal(activeProjectPath || undefined).catch((e) =>
                setErrorMsg(String(e))
              )
            }
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "#2d2d30",
              borderColor: "#3c3c3c",
              color: "#e5e7eb",
            }}
          >
            <Terminal className="h-3 w-3" />
            OS Shell
          </button>
          <button
            type="button"
            onClick={onOpenTerminalDrawer}
            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium"
            style={{
              backgroundColor: "#2d2d30",
              borderColor: "#3c3c3c",
              color: "#e5e7eb",
            }}
          >
            <Terminal className="h-3 w-3" style={{ color: "#2dd4bf" }} />
            Terminal
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="rounded border p-1"
            style={{
              backgroundColor: "#2d2d30",
              borderColor: "#3c3c3c",
              color: "#e5e7eb",
            }}
            title={isFullscreen ? "Exit Fullscreen" : "Fullscreen Editor"}
          >
            {isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Drag & Drop Banner */}
      {isDropActive && (
        <div
          className="px-4 py-2 text-center text-xs font-semibold"
          style={{ backgroundColor: "#0d9488", color: "#ffffff" }}
        >
          {language === "bn"
            ? "যেকোনো ফোল্ডার বা project.json এখানে ছাড়ুন — প্রজেক্ট ওপেন হবে অথবা নতুন প্রজেক্ট তৈরি হবে!"
            : "Drop any folder (or project.json) here — opens existing project or initializes a new one automatically!"}
        </div>
      )}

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
      {showSetupDrawer && (
        <div
          className="grid shrink-0 gap-4 border-b p-3.5 lg:grid-cols-2"
          style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}
        >
          <form onSubmit={handleCreate} className="space-y-2">
            <div className="flex items-center justify-between">
              <h3
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "#2dd4bf" }}
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Create New Project Folder on Disk
              </h3>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Project Name"
                required
                className="rounded border px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={baseDir}
                onChange={(e) => setBaseDir(e.target.value)}
                placeholder="~/Movies/AI-Film-Studio"
                required
                className="rounded border px-2.5 py-1.5 font-mono text-[11px]"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-[10px]" style={{ color: "#9ca3af" }}>
                Auto-creates {FOLDER_STRUCTURE.length} folders + project.json
              </span>
              <button
                type="submit"
                className="shrink-0 rounded px-3 py-1 text-xs font-semibold"
                style={{ backgroundColor: "#14b8a6", color: "#0b1118" }}
              >
                Create Folder
              </button>
            </div>
          </form>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3
                className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "#2dd4bf" }}
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Open Existing Project / Drop JSON
              </h3>
              <button
                type="button"
                onClick={() => setShowSetupDrawer(false)}
                className="rounded p-0.5"
                style={{ color: "#9ca3af" }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={loadPath}
                onChange={(e) => setLoadPath(e.target.value)}
                placeholder="~/Movies/AI-Film-Studio/my-project"
                className="flex-1 rounded border px-2.5 py-1.5 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => handleLoadFromPath(loadPath)}
                className="rounded px-3 py-1.5 text-xs font-semibold"
                style={{ backgroundColor: "#14b8a6", color: "#0b1118" }}
              >
                Load
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) importJsonFile(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                style={{
                  backgroundColor: "#2d2d30",
                  borderColor: "#3c3c3c",
                  color: "#5eead4",
                }}
              >
                <Upload className="h-3 w-3" />
                Import project.json
              </button>
              <button
                type="button"
                onClick={handleBackupJson}
                className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px]"
                style={{
                  backgroundColor: "#2d2d30",
                  borderColor: "#3c3c3c",
                  color: "#e5e7eb",
                }}
              >
                <Download className="h-3 w-3" />
                Backup JSON
              </button>
              {recentProjects.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  {recentProjects.slice(0, 6).map((rp) => {
                    const isCurrent = rp.path === activeProjectPath;
                    return (
                      <button
                        key={rp.path}
                        type="button"
                        onClick={() => void handleOpenOrInitFolder(rp.path)}
                        title={rp.path}
                        className="rounded border px-2 py-0.5 font-mono text-[10px] transition hover:brightness-110"
                        style={{
                          backgroundColor: isCurrent ? "rgba(20,184,166,0.2)" : "#2d2d30",
                          borderColor: isCurrent ? "rgba(20,184,166,0.5)" : "#3c3c3c",
                          color: isCurrent ? "#5eead4" : "#d4d4d4",
                        }}
                      >
                        {rp.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Split Workbench Area (Full Height) */}
      <div ref={workbenchRef} className="flex min-h-0 flex-1 overflow-hidden">
        {/* Authentic VS Code Activity Bar (42px vertical icon rail) */}
        <div
          className="flex w-[42px] shrink-0 flex-col items-center gap-1 border-r py-2"
          style={{ backgroundColor: "#181818", borderColor: "#2b2b2b" }}
        >
          <button
            type="button"
            onClick={() => setExplorerOpen((o) => !o)}
            title="Toggle Explorer Sidebar"
            className="relative flex h-9 w-full items-center justify-center transition hover:text-white"
            style={{ color: explorerOpen ? "#ffffff" : "#858585" }}
          >
            {explorerOpen && <span className="absolute left-0 top-1 bottom-1 w-0.5 bg-teal-400" />}
            <FolderOpen className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => setQuickOpenVisible(true)}
            title="Quick Open File (Ctrl+P)"
            className="flex h-9 w-full items-center justify-center text-[#858585] transition hover:text-white"
          >
            <Search className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (openTabs.length >= 2) {
                setSplitCompareEnabled((prev) => {
                  const next = !prev;
                  if (next && !compareTabPath) {
                    const other = openTabs.find((t) => t.node.path !== activeTabPath);
                    if (other) setCompareTabPath(other.node.path);
                  }
                  return next;
                });
              }
            }}
            title="Split Editor Right"
            className="flex h-9 w-full items-center justify-center transition hover:text-white"
            style={{ color: splitCompareEnabled ? "#2dd4bf" : "#858585" }}
          >
            <Columns2 className="h-4.5 w-4.5" />
          </button>
          <button
            type="button"
            onClick={() => setRightPanelOpen((o) => !o)}
            title="Toggle Right Inspector / Live Preview"
            className="flex h-9 w-full items-center justify-center transition hover:text-white"
            style={{ color: rightPanelOpen ? "#2dd4bf" : "#858585" }}
          >
            <PanelRight className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Left Explorer Sidebar (Resizable & Collapsible) */}
        {explorerOpen && (
        <div
          className="vscode-sidebar flex shrink-0 flex-col border-r"
          style={{ width: `${leftSidebarWidth}px` }}
        >
          <div
            className="flex items-center justify-between border-b px-3 py-2"
            style={{ borderColor: "#2b2b2b" }}
          >
            <span
              className="text-[10.5px] font-bold uppercase tracking-widest"
              style={{ color: "#bbbbbb" }}
            >
              Explorer
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleResetProjectStructure()}
                title={language === "bn" ? "ফোল্ডার স্ট্রাকচার রিসেট / মিসিং ফোল্ডার তৈরি" : "Reset / repair folder structure"}
                className="rounded p-1 hover:bg-white/10"
                style={{ color: "#cccccc" }}
              >
                <RotateCcw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => refreshTree()}
                className="rounded p-1 hover:bg-white/10"
                style={{ color: "#cccccc" }}
                title="Refresh folder tree"
              >
                <RefreshCw className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => setExpandedDirs(new Set(collectAllDirPaths(rawTree)))}
                className="rounded px-1.5 text-xs hover:bg-white/10"
                style={{ color: "#cccccc" }}
                title="Expand all"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => setExpandedDirs(new Set())}
                className="rounded px-1.5 text-xs hover:bg-white/10"
                style={{ color: "#cccccc" }}
                title="Collapse all"
              >
                −
              </button>
            </div>
          </div>

          <div className="border-b px-2 py-2" style={{ borderColor: "#2b2b2b" }}>
            <div
              className="flex items-center gap-1.5 rounded border px-2 py-1"
              style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c" }}
            >
              <Search className="h-3 w-3 shrink-0" style={{ color: "#9ca3af" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter files..."
                className="w-full border-0 bg-transparent p-0 font-mono text-[11px] focus:outline-none"
                style={{ border: "none", backgroundColor: "transparent" }}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-1">
            {visibleTree.length === 0 ? (
              <p className="px-3 py-4 text-[11px]" style={{ color: "#9ca3af" }}>
                No matching files.
              </p>
            ) : (
              renderTreeNodes(visibleTree)
            )}
          </div>
        </div>

        )}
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

        {/* Center Editor Area (Top-to-Bottom Split Groups) */}
        <div
          className="flex min-w-0 flex-1 flex-col"
          style={{ backgroundColor: "#1e1e1e" }}
        >
          {/* VS Code Top Controls + Left Group Tab Bar (Drop Target) */}
          <div
            className="flex shrink-0 items-center justify-between border-b"
            style={{
              backgroundColor: dragHoverGroup === "left" ? "rgba(20,184,166,0.12)" : "#252526",
              borderColor: dragHoverGroup === "left" ? "#14b8a6" : "#2b2b2b",
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragHoverGroup("left");
            }}
            onDragLeave={() => setDragHoverGroup(null)}
            onDrop={(e) => {
              e.preventDefault();
              setDragHoverGroup(null);
              const tabPath = e.dataTransfer.getData("application/x-afas-tab");
              const fileJson = e.dataTransfer.getData("application/x-afas-file");
              if (tabPath) moveTabToGroup(tabPath, "left");
              else if (fileJson) {
                try {
                  void openFileInGroup(JSON.parse(fileJson) as ProjectTreeNode, "left");
                } catch {}
              }
            }}
          >
            <div className="flex min-w-0 flex-1 items-center overflow-x-auto">
              {(leftTabs.length > 0 ? leftTabs : openTabs).map((t) => {
                const isActive = t.node.path === activeTabPath;
                const dirty = t.content !== t.originalContent;
                return (
                  <div
                    key={t.node.path}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("application/x-afas-tab", t.node.path);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onClick={() => {
                      setSelectedFolder(null);
                      setActiveTabPath(t.node.path);
                      setFocusedGroup("left");
                    }}
                    className="group flex shrink-0 cursor-pointer items-center gap-1.5 border-r px-3 py-2 text-[11.5px]"
                    style={{
                      backgroundColor: isActive ? "#1e1e1e" : "#2d2d2d",
                      borderRightColor: "#252526",
                      borderTop: isActive ? "2px solid #14b8a6" : "2px solid transparent",
                      color: isActive ? "#ffffff" : "#b3b3b3",
                    }}
                  >
                    {renderFileIcon(t.node)}
                    <span className="font-mono">{t.node.name}</span>
                    {dirty && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: "#fbbf24" }}
                      />
                    )}
                    <button
                      type="button"
                      onClick={(e) => closeTab(t.node.path, e)}
                      className="ml-1 rounded p-0.5 hover:bg-white/15"
                      style={{ color: "#9ca3af" }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveTabToGroup(t.node.path, "right");
                      }}
                      title="Move tab to Right Split Group"
                      className="hidden rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-teal-300 group-hover:inline-flex"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center gap-1 px-2">
              <button
                type="button"
                onClick={() => setQuickOpenVisible(true)}
                title="Quick Open File (Ctrl+P)"
                className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-slate-100"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setWordWrapEnabled((w) => !w)}
                title="Toggle Word Wrap"
                className={`rounded p-1 hover:bg-white/10 ${wordWrapEnabled ? "text-teal-300" : "text-slate-400"}`}
              >
                <WrapText className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMinimapEnabled((m) => !m)}
                title="Toggle Minimap"
                className={`rounded p-1 hover:bg-white/10 ${minimapEnabled ? "text-teal-300" : "text-slate-400"}`}
              >
                <MapIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditorFontSize((s) => Math.max(11, s - 1))}
                title="Decrease Font Size"
                className="rounded px-1 text-[10px] font-bold text-slate-400 hover:bg-white/10 hover:text-slate-100"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setEditorFontSize((s) => Math.min(20, s + 1))}
                title="Increase Font Size"
                className="rounded px-1 text-[10px] font-bold text-slate-400 hover:bg-white/10 hover:text-slate-100"
              >
                A+
              </button>
              <button
                type="button"
                onClick={() => setRightPanelOpen((o) => !o)}
                title="Toggle Right Inspector / Live Preview Panel"
                className={`rounded p-1 hover:bg-white/10 ${rightPanelOpen ? "text-teal-300" : "text-slate-400"}`}
              >
                <PanelRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Active Editor / Preview */}
          {activeTab ? (
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Breadcrumb */}
              <div
                className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5"
                style={{ backgroundColor: "#1e1e1e", borderColor: "#2b2b2b" }}
              >
                <span className="truncate font-mono text-[11px]" style={{ color: "#9ca3af" }}>
                  {activeProjectName} / {activeTab.node.rel_path}
                </span>
                <div className="flex items-center gap-1.5">
                  {activeKind === "text" && (
                    <>
                      <button
                        type="button"
                        onClick={copyActiveContent}
                        className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px]"
                        style={{
                          backgroundColor: "#2d2d30",
                          borderColor: "#3c3c3c",
                          color: "#e5e7eb",
                        }}
                      >
                        {copied ? (
                          <Check className="h-3 w-3" style={{ color: "#34d399" }} />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => saveActiveTab()}
                        className="inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-[10.5px] font-semibold"
                        style={{
                          backgroundColor: isDirty ? "#14b8a6" : "#2d2d30",
                          color: isDirty ? "#0b1118" : "#e5e7eb",
                          border: isDirty ? "none" : "1px solid #3c3c3c",
                        }}
                      >
                        <Save className="h-3 w-3" />
                        Save
                      </button>
                    </>
                  )}
                  {openTabs.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSplitCompareEnabled((prev) => {
                          const next = !prev;
                          if (next && !compareTabPath) {
                            const other = openTabs.find((t) => t.node.path !== activeTabPath);
                            if (other) setCompareTabPath(other.node.path);
                          }
                          return next;
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10.5px] font-semibold transition"
                      style={{
                        backgroundColor: splitCompareEnabled ? "#14b8a6" : "#2d2d30",
                        borderColor: splitCompareEnabled ? "#14b8a6" : "#3c3c3c",
                        color: splitCompareEnabled ? "#0b1118" : "#e5e7eb",
                      }}
                      title={
                        language === "bn"
                          ? "পাশাপাশি দুটি ফাইল খুলে তুলনা ও এডিট করুন"
                          : "Open two files side-by-side to compare & edit"
                      }
                    >
                      <Columns2 className="h-3 w-3" />
                      {language === "bn" ? "তুলনা (Split)" : "Compare"}
                    </button>
                  )}
                  {activeKind === "text" && activeTab.node.ext.toLowerCase() === "md" && (
                    <div
                      className="flex items-center overflow-hidden rounded border"
                      style={{ borderColor: "#3c3c3c", backgroundColor: "#1e1e1e" }}
                    >
                      {(["edit", "split", "preview"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setMdViewMode(mode)}
                          className="px-2 py-0.5 text-[10.5px] font-semibold capitalize transition"
                          style={{
                            backgroundColor: mdViewMode === mode ? "#14b8a6" : "transparent",
                            color: mdViewMode === mode ? "#0b1118" : "#cbd5e1",
                          }}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  )}
                  {activeKind === "image" && (
                    <>
                      <button
                        type="button"
                        onClick={() => setImageZoom((z) => Math.max(0.25, z - 0.25))}
                        className="rounded border p-1"
                        style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        <ZoomOut className="h-3 w-3" />
                      </button>
                      <span className="font-mono text-[10.5px]" style={{ color: "#d4d4d4" }}>
                        {Math.round(imageZoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => setImageZoom((z) => Math.min(3, z + 0.25))}
                        className="rounded border p-1"
                        style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        <ZoomIn className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setImageZoom(1)}
                        className="rounded border p-1"
                        style={{ backgroundColor: "#2d2d30", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        <RotateCcw className="h-3 w-3" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Body */}
              <div className={splitCompareEnabled && compareTab ? "flex min-h-0 flex-1 overflow-hidden" : "min-h-0 flex-1 overflow-hidden"}>
                <div
                  className="h-full min-h-0 overflow-hidden"
                  style={{ width: splitCompareEnabled && compareTab ? `${splitPercent}%` : "100%" }}
                  onClick={() => setFocusedGroup("left")}
                >
                {activeTab.loading ? (
                  <div
                    className="flex h-full items-center justify-center text-xs"
                    style={{ color: "#9ca3af" }}
                  >
                    Loading file...
                  </div>
                ) : activeTab.error ? (
                  <div className="p-4 text-xs" style={{ color: "#fca5a5" }}>
                    {activeTab.error}
                  </div>
                ) : activeKind === "text" && activeTab.node.ext.toLowerCase() === "md" ? (
                  <div className="flex h-full min-h-0 w-full overflow-hidden">
                    {(mdViewMode === "edit" || mdViewMode === "split") && (
                      <div className={mdViewMode === "split" ? "h-full min-h-0 w-1/2 border-r" : "h-full min-h-0 w-full"} style={{ borderColor: "#2b2b2b" }}>
                        <Editor
                          height="100%"
                          width="100%"
                          theme="vs-dark"
                          path={activeTab.node.path}
                          language="markdown"
                          value={activeTab.content ?? ""}
                          onChange={(val) => updateActiveTabContent(val ?? "")}
                          onMount={handleMonacoMount}
                          options={{
                            fontSize: 13,
                            fontFamily:
                              "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace",
                            fontLigatures: true,
                            minimap: { enabled: false },
                            wordWrap: "on",
                            smoothScrolling: true,
                            automaticLayout: true,
                            scrollBeyondLastLine: false,
                            tabSize: 2,
                            renderLineHighlight: "all",
                          }}
                        />
                      </div>
                    )}
                    {(mdViewMode === "preview" || mdViewMode === "split") && (
                      <div
                        className={mdViewMode === "split" ? "h-full w-1/2 overflow-y-auto p-6" : "h-full w-full overflow-y-auto p-8"}
                        style={{ backgroundColor: "#14181f" }}
                      >
                        <div
                          className="mx-auto max-w-3xl text-sm"
                          dangerouslySetInnerHTML={{
                            __html: renderMarkdownToHtml(activeTab.content ?? ""),
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : activeKind === "text" ? (
                  <Editor
                    height="100%"
                    width="100%"
                    theme="vs-dark"
                    path={activeTab.node.path}
                    language={getMonacoLanguage(activeTab.node.ext)}
                    value={activeTab.content ?? ""}
                    onChange={(val) => updateActiveTabContent(val ?? "")}
                    onMount={handleMonacoMount}
                    options={{
                      fontSize: editorFontSize,
                      fontFamily:
                        "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace",
                      fontLigatures: true,
                      minimap: { enabled: minimapEnabled },
                      wordWrap: wordWrapEnabled ? "on" : "off",
                      smoothScrolling: true,
                      automaticLayout: true,
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      renderLineHighlight: "all",
                    }}
                  />
                ) : activeKind === "image" ? (
                  <div
                    className="flex h-full items-center justify-center overflow-auto p-6"
                    style={{ backgroundColor: "#141414" }}
                  >
                    <img
                      src={activeMediaUrl}
                      alt={activeTab.node.name}
                      style={{ transform: `scale(${imageZoom})`, transformOrigin: "center" }}
                      className="max-h-full max-w-full rounded border border-white/10 object-contain transition-transform"
                    />
                  </div>
                ) : activeKind === "video" ? (
                  <div className="flex h-full flex-col items-center justify-center bg-black p-4">
                    <video
                      src={activeMediaUrl}
                      controls
                      playsInline
                      className="max-h-full max-w-full rounded border border-white/10"
                    />
                  </div>
                ) : activeKind === "audio" ? (
                  <div
                    className="flex h-full flex-col items-center justify-center gap-4 p-6"
                    style={{ backgroundColor: "#141414" }}
                  >
                    <div
                      className="flex h-20 w-20 items-center justify-center rounded-2xl border"
                      style={{
                        backgroundColor: "rgba(244, 114, 182, 0.12)",
                        borderColor: "rgba(244, 114, 182, 0.35)",
                      }}
                    >
                      <Music className="h-10 w-10" style={{ color: "#f472b6" }} />
                    </div>
                    <p className="font-mono text-sm font-semibold" style={{ color: "#f3f4f6" }}>
                      {activeTab.node.name}
                    </p>
                    <audio src={activeMediaUrl} controls className="w-full max-w-md" />
                  </div>
                ) : activeKind === "pdf" ? (
                  <iframe
                    src={activeMediaUrl}
                    title={activeTab.node.name}
                    className="h-full w-full border-0 bg-white"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-6">
                    <FileIcon className="h-10 w-10" style={{ color: "#6b7280" }} />
                    <p className="font-mono text-sm" style={{ color: "#f3f4f6" }}>
                      {activeTab.node.name}
                    </p>
                    <p className="text-xs" style={{ color: "#9ca3af" }}>
                      {formatBytes(activeTab.node.size_bytes)} — Binary file
                    </p>
                  </div>
                )}
                </div>
                {splitCompareEnabled && compareTab && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    onMouseDown={(e) => startDragResize("split", e)}
                    className="w-1 shrink-0 cursor-col-resize bg-[#2b2b2b] transition hover:bg-teal-500"
                    title="Drag to resize Split Editors"
                  />
                )}
                {splitCompareEnabled && compareTab && (
                  <div
                    className="flex h-full min-h-0 flex-1 flex-col overflow-hidden"
                    style={{
                      backgroundColor: dragHoverGroup === "right" ? "rgba(20,184,166,0.08)" : "#1a1a1a",
                      outline: dragHoverGroup === "right" ? "1px solid #14b8a6" : "none",
                    }}
                    onClick={() => setFocusedGroup("right")}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragHoverGroup("right");
                    }}
                    onDragLeave={() => setDragHoverGroup(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragHoverGroup(null);
                      const tabPath = e.dataTransfer.getData("application/x-afas-tab");
                      const fileJson = e.dataTransfer.getData("application/x-afas-file");
                      if (tabPath) moveTabToGroup(tabPath, "right");
                      else if (fileJson) {
                        try {
                          void openFileInGroup(JSON.parse(fileJson) as ProjectTreeNode, "right");
                        } catch {}
                      }
                    }}
                  >
                    {rightTabs.length > 0 && (
                      <div className="flex shrink-0 items-center overflow-x-auto border-b" style={{ backgroundColor: "#252526", borderColor: "#2b2b2b" }}>
                        {rightTabs.map((rt) => (
                          <div
                            key={rt.node.path}
                            draggable
                            onDragStart={(e) => e.dataTransfer.setData("application/x-afas-tab", rt.node.path)}
                            onClick={() => {
                              setRightActiveTabPath(rt.node.path);
                              setCompareTabPath(rt.node.path);
                            }}
                            className="group flex shrink-0 cursor-pointer items-center gap-1.5 border-r px-2.5 py-1 text-[11px]"
                            style={{
                              backgroundColor: compareTab.node.path === rt.node.path ? "#1e1e1e" : "#2d2d30",
                              borderColor: "#2b2b2b",
                              color: compareTab.node.path === rt.node.path ? "#ffffff" : "#9ca3af",
                            }}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                moveTabToGroup(rt.node.path, "left");
                              }}
                              title="Move tab back to Left Group"
                              className="rounded p-0.5 hover:bg-white/10 hover:text-teal-300"
                            >
                              <ArrowLeft className="h-3 w-3" />
                            </button>
                            <span className="truncate font-mono">{rt.node.name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    <div
                      className="flex shrink-0 items-center justify-between gap-2 border-b px-2.5 py-1"
                      style={{ backgroundColor: "#202022", borderColor: "#2b2b2b" }}
                    >
                      <select
                        value={compareTab.node.path}
                        onChange={(e) => setCompareTabPath(e.target.value)}
                        className="max-w-[70%] truncate rounded border px-2 py-0.5 font-mono text-[10.5px]"
                        style={{ backgroundColor: "#161618", borderColor: "#3c3c3c", color: "#e5e7eb" }}
                      >
                        {openTabs.map((t) => (
                          <option key={t.node.path} value={t.node.path}>
                            {t.node.rel_path}
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1">
                        {getFileKind(compareTab.node.ext) === "text" && (
                          <button
                            type="button"
                            onClick={() => saveTabByPath(compareTab.node.path)}
                            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor:
                                compareTab.content !== compareTab.originalContent ? "#14b8a6" : "#2d2d30",
                              color:
                                compareTab.content !== compareTab.originalContent ? "#0b1118" : "#e5e7eb",
                              border:
                                compareTab.content !== compareTab.originalContent ? "none" : "1px solid #3c3c3c",
                            }}
                          >
                            <Save className="h-2.5 w-2.5" />
                            Save
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setSplitCompareEnabled(false)}
                          className="rounded p-0.5 hover:bg-white/10"
                          style={{ color: "#9ca3af" }}
                          title="Close Compare Pane"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <div className="min-h-0 flex-1 overflow-hidden">
                      {compareTab.loading ? (
                        <div className="flex h-full items-center justify-center text-xs" style={{ color: "#9ca3af" }}>
                          Loading file...
                        </div>
                      ) : getFileKind(compareTab.node.ext) === "text" ? (
                        <Editor
                          height="100%"
                          width="100%"
                          theme="vs-dark"
                          path={`compare::${compareTab.node.path}`}
                          language={getMonacoLanguage(compareTab.node.ext)}
                          value={compareTab.content ?? ""}
                          onChange={(val) => updateTabContentByPath(compareTab.node.path, val ?? "")}
                          options={{
                            fontSize: 12.5,
                            fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, Monaco, Consolas, monospace",
                            minimap: { enabled: false },
                            wordWrap: "on",
                            automaticLayout: true,
                            scrollBeyondLastLine: false,
                            tabSize: 2,
                          }}
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-4 text-xs" style={{ color: "#9ca3af" }}>
                          Side-by-side editing is available for text/JSON/Markdown files.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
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
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {selectedFolder.children.map((child) => (
                    <button
                      key={child.path}
                      type="button"
                      onClick={() => openFileNode(child)}
                      className="flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left transition hover:border-teal-500/60"
                      style={{ backgroundColor: "#252526", borderColor: "#333333" }}
                    >
                      {renderFileIcon(child)}
                      <div className="min-w-0 flex-1">
                        <p
                          className="truncate font-mono text-[12px]"
                          style={{ color: "#e5e7eb" }}
                        >
                          {child.name}
                        </p>
                        <p className="text-[10.5px]" style={{ color: "#9ca3af" }}>
                          {child.is_dir
                            ? `${child.children.length} item(s)`
                            : formatBytes(child.size_bytes)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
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

        {/* Right Inspector Panel (Resizable Live Preview & Outline) — correctly inside flex row! */}
        {rightPanelOpen && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              onMouseDown={(e) => startDragResize("right", e)}
              className="w-1 shrink-0 cursor-col-resize bg-[#2b2b2b] transition hover:bg-teal-500"
              title="Drag to resize Right Inspector"
            />
            <div
              className="flex shrink-0 flex-col border-l"
              style={{ width: `${rightPanelWidth}px`, backgroundColor: "#1b1e24", borderColor: "#2b2b2b" }}
            >
              <div className="flex shrink-0 items-center justify-between border-b px-2.5 py-1.5" style={{ borderColor: "#2b2b2b" }}>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("preview")}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold ${
                      rightPanelTab === "preview" ? "bg-teal-500/20 text-teal-300" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Eye className="h-3 w-3" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightPanelTab("outline")}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10.5px] font-semibold ${
                      rightPanelTab === "outline" ? "bg-teal-500/20 text-teal-300" : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <ListTree className="h-3 w-3" />
                    Outline
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setRightPanelOpen(false)}
                  className="rounded p-0.5 text-slate-400 hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-3 text-xs text-slate-300">
                {!activeTab ? (
                  <p className="text-[11px] text-slate-500">Select a file to inspect or preview it here.</p>
                ) : rightPanelTab === "preview" ? (
                  activeTab.node.ext.toLowerCase() === "md" ? (
                    <div
                      className="prose prose-invert max-w-none text-xs"
                      dangerouslySetInnerHTML={{ __html: renderMarkdownToHtml(activeTab.content ?? "") }}
                    />
                  ) : activeTab.node.ext.toLowerCase() === "json" ? (
                    <pre className="whitespace-pre-wrap break-words font-mono text-[10.5px] text-emerald-200/90">
                      {(() => {
                        try {
                          return JSON.stringify(JSON.parse(activeTab.content ?? "{}"), null, 2);
                        } catch {
                          return activeTab.content ?? "";
                        }
                      })()}
                    </pre>
                  ) : (
                    <pre className="whitespace-pre-wrap break-words font-mono text-[10.5px] text-slate-300">
                      {activeTab.content ?? ""}
                    </pre>
                  )
                ) : (
                  <div className="space-y-3">
                    <div className="rounded border border-slate-800 bg-slate-950/60 p-2.5 font-mono text-[10.5px]">
                      <p className="font-bold text-teal-300">{activeTab.node.name}</p>
                      <p className="mt-0.5 break-all text-slate-400">{activeTab.node.rel_path}</p>
                      <p className="mt-2 text-slate-300">
                        Lines: {(activeTab.content ?? "").split("\n").length} · Chars: {(activeTab.content ?? "").length}
                      </p>
                    </div>
                    {activeTab.node.ext.toLowerCase() === "json" && (
                      <div className="space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">JSON Top Keys</p>
                        {(() => {
                          try {
                            const obj = JSON.parse(activeTab.content ?? "{}");
                            const keys = obj && typeof obj === "object" ? Object.keys(obj) : [];
                            return keys.map((k) => (
                              <div key={k} className="truncate rounded bg-slate-900/70 px-2 py-1 font-mono text-[10.5px] text-slate-300">
                                {k}
                              </div>
                            ));
                          } catch {
                            return <p className="text-[10.5px] text-amber-400">Invalid JSON</p>;
                          }
                        })()}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Authentic Slim VS Code Bottom Status Bar (fixed h-6) */}
      <div
        className="flex h-6 shrink-0 items-center justify-between border-t px-3 font-mono text-[10.5px]"
        style={{ backgroundColor: "#181818", borderColor: "#2b2b2b", color: "#cccccc" }}
      >
        <div className="flex items-center gap-3 truncate">
          <span className="font-bold">{activeProjectName}</span>
          {activeTab && <span className="truncate opacity-90">{activeTab.node.rel_path}</span>}
          {activeTab && (
            <span className="hidden opacity-85 sm:inline">
              Ln {(activeTab.content ?? "").split("\n").length} · Ch {(activeTab.content ?? "").length}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="hidden sm:inline">UTF-8</span>
          <span>Wrap: {wordWrapEnabled ? "ON" : "OFF"}</span>
          <button
            type="button"
            onClick={() => setQuickOpenVisible(true)}
            className="hidden underline-offset-2 hover:underline md:inline"
          >
            Ctrl+P Quick Open
          </button>
          <button
            type="button"
            onClick={() => setRightPanelOpen((o) => !o)}
            className="underline-offset-2 hover:underline"
          >
            {rightPanelOpen ? "Hide Inspector" : "Inspector"}
          </button>
        </div>
      </div>

      <VsCodeQuickOpenModal
        isOpen={quickOpenVisible}
        files={flattenFiles(rawTree)}
        targetGroup={focusedGroup}
        onClose={() => setQuickOpenVisible(false)}
        onSelectFile={(node, group) => void openFileInGroup(node, group)}
      />

      {/* Explorer Right-Click Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-[100] min-w-[180px] overflow-hidden rounded-lg border py-1 shadow-2xl"
          style={{
            top: contextMenu.y,
            left: contextMenu.x,
            backgroundColor: "#1f242c",
            borderColor: "#3c3c3c",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              const target = contextMenu.node;
              setContextMenu(null);
              void openFileNode(target);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-slate-200 hover:bg-white/10"
          >
            <FolderOpen className="h-3.5 w-3.5 text-teal-400" />
            {language === "bn" ? "ওপেন করুন" : "Open"}
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(contextMenu.node.rel_path);
              setContextMenu(null);
              onLog("info", "Project", `Copied path: ${contextMenu.node.rel_path}`);
            }}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-slate-200 hover:bg-white/10"
          >
            <Copy className="h-3.5 w-3.5 text-slate-400" />
            {language === "bn" ? "পাথ কপি করুন" : "Copy Relative Path"}
          </button>
          <div className="my-1 border-t border-white/10" />
          <button
            type="button"
            onClick={() => void handleDeleteNode(contextMenu.node)}
            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[12px] text-rose-400 hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {language === "bn" ? "ডিলিট করুন" : "Delete from Disk"}
          </button>
        </div>
      )}
    </div>
  );
};
