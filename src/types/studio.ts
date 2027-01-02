export type Language = "en" | "bn";
export type Currency = "USD" | "INR";
export type ThemeMode = "system" | "light" | "dark";

export type StudioTab =
  | "projects"
  | "references"
  | "audience"
  | "story"
  | "ad"
  | "audio"
  | "video"
  | "cartoon"
  | "editor"
  | "api"
  | "cost"
  | "prompts"
  | "settings";

export type ProductionFormat =
  | "youtube_16_9"
  | "reels_9_16"
  | "square_ad_1_1"
  | "feed_ad_4_5"
  | "comic_book";

export type AspectRatio = "16:9" | "9:16" | "1:1" | "4:5";

export interface CharacterLookVariant {
  id: string;
  label: string;
  wardrobe: string;
  positiveNotes?: string;
  negativeNotes?: string;
  poseAction?: string;
  voiceStyle?: string;
  linkedProps?: string;
}

export interface CharacterCard {
  id: string;
  name: string;
  ageBuild: string;
  wardrobe: string;
  personality: string;
  visualSignature: string;
  looks?: CharacterLookVariant[];
}

export interface EnvironmentCard {
  id: string;
  name: string;
  timeOfDay: string;
  weatherMood: string;
  lightingDetails: string;
}

export interface PropCard {
  id: string;
  name: string;
  materialColor: string;
  conditionEra: string;
  usedBy: string;
}

export type PlotBeatType = "beginning" | "conflict" | "twist" | "climax" | "ending";

export interface PlotBeat {
  id: string;
  type: PlotBeatType;
  title: string;
  summary: string;
}

export interface AudienceProfile {
  brandName: string;
  productName: string;
  targetAudience: string;
  ageGroup: string;
  region: string;
  campaignGoal: string;
  tone: string;
  ctaText: string;
  ctaEnabled?: boolean;
  storyLanguage?: "en" | "bn" | "hi" | "multi";
  filmGenre?: string;
  characterCount?: number;
  charactersSummary?: string;
  environment?: string;
  storyOverview?: string;
  plotFlow?: string;
  characterCards?: CharacterCard[];
  environmentCards?: EnvironmentCard[];
  propCards?: PropCard[];
  plotBeats?: PlotBeat[];
  format: ProductionFormat;
  durationSec: number;
  completedSteps: number[];
}

export interface DialogueLine {
  id: string;
  speaker: string;
  emotion: string;
  action?: string;
  lookLabel?: string;
  language?: "en" | "bn" | "hi" | "multi";
  text: string;
}

export interface ShotDivision {
  shotNumber: number;
  act: string;
  timecode: string;
  durationSec: number;
  suggestedScenes: number;
  camera: string;
  beat: string;
  sceneDetails?: string;
  attachedKeywords?: string[];
  lookOverride?: string;
}

export interface StoryScene {
  id: string;
  sceneNumber: number;
  shotNumber?: number;
  title: string;
  shotDetails?: string;
  attachedKeywords?: string[];
  location: string;
  visualPrompt: string;
  cameraMove: string;
  characterMotion?: string;
  lookOverride?: string;
  durationSec: number;
  dialogues: DialogueLine[];
}

export type ImageAssetCategory =
  | "character_sheet"
  | "background"
  | "prop"
  | "keyframe"
  | "banner";

export interface AdAsset {
  id: string;
  type: "banner" | "picture" | "video";
  assetCategory?: ImageAssetCategory;
  aspectRatio: AspectRatio;
  headline: string;
  subheadline: string;
  cta: string;
  platform: string;
  stylePreset: string;
  visualPrompt: string;
  accentColor: string;
  createdAt: string;
  shotNumber?: number;
  sceneNumber?: number;
  frameNumber?: number;
  folderPath?: string;
  savedFileName?: string;
  imageFilePath?: string;
  mediaRelativePath?: string;
  imageUrl?: string;
  providerName?: string;
  modelId?: string;
}

export type BubbleStyle = "speech" | "thought" | "shout" | "caption";

export interface ComicBubble {
  id: string;
  text: string;
  style: BubbleStyle;
  x: number;
  y: number;
}

export interface ComicPanel {
  id: string;
  panelNumber: number;
  chapterNumber?: number;
  chapterTitle?: string;
  shotLabel?: string;
  title: string;
  scenePrompt: string;
  characterAction: string;
  bgGradient: string;
  bubbles: ComicBubble[];
}

export interface CartoonScene {
  id: string;
  chapterNumber?: number;
  chapterTitle?: string;
  imagePlacement?: "start" | "middle" | "end" | "none";
  audioCue?: string;
  shotLabel?: string;
  title: string;
  style: string;
  durationSec: number;
  voiceActor: string;
  dialogue: string;
  motionPrompt: string;
}

export type TrackId = "V2" | "V1" | "A1" | "A2" | "A3" | "T1";

export interface TimelineClip {
  id: string;
  track: TrackId;
  kind: "video" | "audio" | "image" | "text";
  name: string;
  sourcePath: string;
  /** Runtime blob URL for real HTML5 preview/playback of imported local files (not persisted across page reloads). */
  mediaUrl?: string;
  /** In-point trim offset inside source media file in seconds. */
  sourceOffsetSec: number;
  startSec: number;
  durationSec: number;
  color: string;
  volume: number;
  opacity: number;
  overlayText?: string;
  notes?: string;
}

export interface MediaAsset {
  id: string;
  name: string;
  kind: "video" | "audio" | "image" | "text";
  durationSec: number;
  sourcePath: string;
  mediaUrl?: string;
  sizeBytes?: number;
  mimeType?: string;
  tag: TrackId;
  overlayText?: string;
}

export type ApiCategory =
  | "llm"
  | "image"
  | "video"
  | "dubbing"
  | "voice"
  | "music"
  | "infra";

export type ApiTier = "free_local" | "third_party_infra" | "optional_paid";

export type BillingModel = "per_request" | "per_minute" | "per_hour" | "per_1k_tokens";

export interface ModelCatalogItem {
  id: string;
  label: string;
  costPerUnitUsd: number;
  unitLabel: string;
  details?: string;
  tier?: "budget" | "balanced" | "flagship";
}

export type AuthHeaderType = "bearer" | "x-api-key" | "api-key" | "query" | "none" | "custom";

export interface ApiProviderConfig {
  id: string;
  name: string;
  providerGroup: "Self-Hosted / Local" | "3rd-Party Gateway / Infra" | "1st-Party Cloud API";
  category: ApiCategory;
  tier: ApiTier;
  billingModel: BillingModel;
  enabled: boolean;
  endpoint: string;
  model: string;
  loadedModels?: string[];
  usedInTabs?: string[];
  apiKey: string;
  costPerUnitUsd: number;
  cloudEquivalentCostPerUnitUsd: number;
  unitLabel: string;
  notes: string;
  // Custom / unknown API hub metadata
  isCustom?: boolean;
  hubGroupName?: string;
  pricingPlanName?: string;
  authHeaderType?: AuthHeaderType;
  customAuthHeaderName?: string;
  modelsEndpoint?: string;
  customModels?: ModelCatalogItem[];
}

export interface SpendEntry {
  id: string;
  date: string;
  providerId: string;
  providerName: string;
  description: string;
  requests: number;
  runtimeMinutes: number;
  units: number;
  amountUsd: number;
}

export interface TauriCommandResult {
  success: boolean;
  exit_code: number;
  stdout: string;
  stderr: string;
  output_path?: string | null;
}

export const APP_VERSION = "1.2.111";
export const APP_NAME = "AI Film Studio Pro";
export const USD_TO_INR_RATE = 92.86;
