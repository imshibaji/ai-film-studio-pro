import { File as FileIcon, Image as ImageIcon } from "lucide-react";
import React from "react";
import { FolderOpen, Folder, FileText, FileJson, FileCode2, Film, Music } from "lucide-react";
import { Language } from "../../types/studio";
import { RecentProjectRef } from ".././ProjectManagerModal";
import { ProjectTreeNode } from "../../utils/tauri";

export interface ProjectWorkspaceViewProps {
  language: Language;
  activeProjectName: string;
  activeProjectPath: string | null;
  recentProjects: RecentProjectRef[];
  getManifestJson: () => string;
  onProjectActivated: (name: string, path: string | null, loadedManifestJson?: string) => void;
  onLog: (level: "info" | "success" | "warn" | "error", source: string, message: string) => void;
  onOpenTerminalDrawer: () => void;
}

export const FOLDER_STRUCTURE = [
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
  "07_exports/subtitles",
  "07_exports/renders",
  "08_scripts",
];

export type FileKind = "text" | "image" | "video" | "audio" | "pdf" | "binary";

export const TEXT_EXTS = new Set([
  "json", "txt", "md", "sh", "bash", "zsh", "js", "jsx", "ts", "tsx", "css",
  "html", "xml", "yaml", "yml", "toml", "ini", "env", "csv", "log", "py", "rs",
  "sql", "srt", "vtt", "ass", "cfg", "conf",
]);
export const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg", "bmp", "avif", "ico"]);
export const VIDEO_EXTS = new Set(["mp4", "mov", "webm", "mkv", "m4v", "avi"]);
export const AUDIO_EXTS = new Set(["mp3", "wav", "ogg", "m4a", "flac", "aac"]);

export function getFileKind(ext: string): FileKind {
  const e = ext.toLowerCase();
  if (IMAGE_EXTS.has(e)) return "image";
  if (VIDEO_EXTS.has(e)) return "video";
  if (AUDIO_EXTS.has(e)) return "audio";
  if (e === "pdf") return "pdf";
  if (TEXT_EXTS.has(e) || e === "") return "text";
  return "binary";
}

export function getMonacoLanguage(ext: string): string {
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

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function renderFileIcon(node: ProjectTreeNode, isOpen = false) {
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

export function buildVirtualPreviewTree(manifestJson: string): {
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

export function collectAllDirPaths(nodes: ProjectTreeNode[]): string[] {
  const out: string[] = [];
  for (const n of nodes) {
    if (n.is_dir) {
      out.push(n.path);
      out.push(...collectAllDirPaths(n.children));
    }
  }
  return out;
}

export function filterTree(nodes: ProjectTreeNode[], query: string): ProjectTreeNode[] {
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

export interface OpenEditorTab {
  node: ProjectTreeNode;
  content?: string;
  originalContent?: string;
  loading?: boolean;
  error?: string;
}

