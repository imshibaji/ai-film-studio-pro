import { useEffect, useMemo, useState } from "react";
import { buildDetailedStoryboardMarkdown } from "../utils/storyboard";
import { renderMarkdownToHtml } from "../utils/markdownPreview";
import type { AudienceProfile, ShotDivision, StoryScene } from "../types/studio";

export type StoryboardPreviewScope = "scene" | "all";

const SCOPE_KEY = "afas_ss_preview_scope_v1";

interface UseStoryboardPreviewParams {
  debouncedPreview: {
    scenes: StoryScene[];
    audience: AudienceProfile;
    shotDivisions: ShotDivision[];
  };
  scenes: StoryScene[];
  audience: AudienceProfile;
  shotDivisions: ShotDivision[];
  activeSceneId: string | null;
  showStoryboardMd: boolean;
  mdViewMode: "html" | "code";
}

export function useStoryboardPreview({
  debouncedPreview,
  scenes,
  audience,
  shotDivisions,
  activeSceneId,
  showStoryboardMd,
  mdViewMode,
}: UseStoryboardPreviewParams) {
  const [previewScope, setPreviewScope] = useState<StoryboardPreviewScope>(() => {
    try {
      const saved = window.localStorage.getItem(SCOPE_KEY);
      if (saved === "scene" || saved === "all") return saved;
    } catch {
      // ignore storage errors
    }
    return "scene";
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(SCOPE_KEY, previewScope);
    } catch {
      // ignore storage errors
    }
  }, [previewScope]);

  const activeParentSceneNum = useMemo(() => {
    const list = debouncedPreview.scenes;
    if (!list.length) return 1;
    const found = activeSceneId ? list.find((s) => s.id === activeSceneId) : null;
    return found?.shotNumber || list[0]?.shotNumber || 1;
  }, [debouncedPreview.scenes, activeSceneId]);

  const previewScenes = useMemo(() => {
    if (previewScope === "all") return debouncedPreview.scenes;
    const filtered = debouncedPreview.scenes.filter(
      (s) => (s.shotNumber || 1) === activeParentSceneNum
    );
    return filtered.length > 0 ? filtered : debouncedPreview.scenes;
  }, [debouncedPreview.scenes, previewScope, activeParentSceneNum]);

  const storyboardMd = useMemo(() => {
    if (!showStoryboardMd) return "";
    return buildDetailedStoryboardMarkdown(
      previewScenes,
      debouncedPreview.audience,
      debouncedPreview.shotDivisions
    );
  }, [
    showStoryboardMd,
    previewScenes,
    debouncedPreview.audience,
    debouncedPreview.shotDivisions,
  ]);

  const storyboardHtml = useMemo(() => {
    if (!showStoryboardMd || mdViewMode !== "html" || !storyboardMd) {
      return { __html: "" };
    }
    return { __html: renderMarkdownToHtml(storyboardMd) };
  }, [showStoryboardMd, mdViewMode, storyboardMd]);

  const getFullStoryboardMd = () =>
    buildDetailedStoryboardMarkdown(scenes, audience, shotDivisions);

  return {
    previewScope,
    setPreviewScope,
    activeParentSceneNum,
    previewSceneCount: previewScenes.length,
    storyboardMd,
    storyboardHtml,
    getFullStoryboardMd,
  };
}
