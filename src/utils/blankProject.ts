import type { AudienceProfile } from "../types/studio";

export function createBlankAudience(projectName: string): AudienceProfile {
  return {
    brandName: "",
    productName: projectName.trim() || "Untitled Project",
    targetAudience: "",
    ageGroup: "",
    region: "",
    campaignGoal: "",
    tone: "cinematic",
    ctaText: "",
    ctaEnabled: false,
    storyLanguage: "en",
    filmGenre: "",
    characterCount: 0,
    charactersSummary: "",
    environment: "",
    storyOverview: "",
    plotFlow: "",
    characterCards: [],
    environmentCards: [],
    propCards: [],
    plotBeats: [],
    format: "youtube_16_9",
    durationSec: 60,
    completedSteps: [],
  };
}

export function createBlankProjectManifestJson(
  projectName: string,
  projectPath: string | null = null
): string {
  const cleanName = projectName.trim() || "Untitled Project";
  return JSON.stringify(
    {
      schemaVersion: "1.2.0",
      projectName: cleanName,
      projectPath,
      updatedAt: new Date().toISOString(),
      audience: createBlankAudience(cleanName),
      shotDivisions: [],
      scenes: [],
      adAssets: [],
      cartoonScenes: [],
      comicPanels: [],
      timelineClips: [],
      spendLedger: [],
    },
    null,
    2
  );
}

const PER_PROJECT_UI_KEYS = [
  "afas_bp_active_page_idx_v1",
  "afas_bp_active_panel_idx_v1",
  "afas_bp_comic_chapter_filter_v1",
  "afas_bp_collapsed_book_ch_v1",
  "afas_bp_collapsed_comic_ch_v1",
  "afas_bp_book_list_scroll_v1",
  "afas_bp_comic_list_scroll_v1",
  "afas_ss_active_shot_v1",
  "afas_ss_collapsed_scenes_v1",
  "afas_ss_collapsed_shots_v1",
  "afas_ss_left_scroll_v1",
  "afas_ss_right_scroll_v1",
  "afas_af_active_div_v1",
  "afas_img_scene_num_v1",
  "afas_img_shot_id_v1",
  "afas_img_char_v1",
  "afas_img_loc_v1",
  "afas_img_prop_v1",
  "afas_aud_shot_filter_v1",
  "afas_aud_scene_id_v1",
  "afas_vid_shot_num_v1",
  "afas_vid_scene_id_v1",
  "afas_ved_selected_clip_v1",
  "afas_ved_final_shot_idx_v1",
  "ref_analyzer_selected_id",
  "ref_analyzer_group",
  "afas_focused_reference_id_v1",
  // Strict project-wise cache isolation (v1.2.116)
  "afas_img_char_base_face_v1",
  "afas_img_folder_filter_v1",
  "afas_img_gen_mode_v1",
  "afas_book_translations_v1",
  "afas_comic_translations_v1",
  "afas_prompt_translations_v1",
  "afas_book_lang_v1",
  "afas_book_lang_custom_v1",
  "afas_story_lang_v1",
  "afas_story_lang_custom_v1",
  "afas_storybook_format_v1",
  "afas_aud_folder_filter_v1",
  "afas_aud_kind_v1",
  "afas_vid_folder_filter_v1",
  "afas_ved_scene_filter_v1",
  "afas_pb_collapsed_chars_v1",
  "afas_pb_collapsed_look_groups_v1",
  "afas_pb_collapsed_looks_v1",
  "afas_concept_backup_before_sample_v1",
  "afas_pending_concept_review_v1",
];

export function clearProjectViewStateFromStorage(): void {
  try {
    PER_PROJECT_UI_KEYS.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // ignore storage errors
  }
}
