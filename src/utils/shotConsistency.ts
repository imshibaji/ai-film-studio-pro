import { AudienceProfile, ShotDivision, StoryScene } from "../types/studio";
import { expandAttachedKeywords, getBibleMatchesForShot } from "./storyboard";

/**
 * Builds a concise, deduplicated visual continuity clause combining:
 * - Character physical identity & wardrobe (characterCards + shot/scene lookOverride)
 * - Scene / shot location & lighting (environmentCards + shot.location)
 * - Hero Props & custom attached keywords (propCards + shot/scene attachedKeywords)
 * Ensures Image Generation & Video Generation prompts always retain Story Studio consistency.
 */
export function buildShotConsistencyClause(
  shot: StoryScene | null | undefined,
  audience: AudienceProfile | null | undefined,
  shotDivisions: ShotDivision[] = []
): string {
  if (!shot || !audience) return "";

  const parentDiv = shot.shotNumber
    ? shotDivisions.find((d) => d.shotNumber === shot.shotNumber)
    : undefined;

  const match = getBibleMatchesForShot(shot, audience, shotDivisions);
  const segments: string[] = [];

  if (match.lockClause) {
    // Strip outer brackets for natural embedding in SDXL/FLUX/Video prompts
    segments.push(match.lockClause.replace(/^\[Bible Lock:\s*/i, "").replace(/\]$/, "").trim());
  }

  // Merge scene-level + shot-level attached keywords/props (includes custom typed props)
  const mergedKeywords = Array.from(
    new Set([
      ...(parentDiv?.attachedKeywords || []),
      ...(shot.attachedKeywords || []),
    ].map((k) => (k || "").trim()).filter(Boolean))
  );

  if (mergedKeywords.length > 0) {
    const expanded = expandAttachedKeywords(mergedKeywords, audience);
    const cleaned = expanded.filter((item) => {
      const lo = item.toLowerCase();
      return !segments.some((s) => s.toLowerCase().includes(lo));
    });
    if (cleaned.length > 0) {
      segments.push(`Attached Props & Keywords: ${cleaned.join(", ")}`);
    }
  }

  if (shot.location?.trim()) {
    const loc = shot.location.trim();
    if (!segments.some((s) => s.toLowerCase().includes(loc.toLowerCase()))) {
      segments.push(`Location: ${loc}`);
    }
  }

  return segments.join(" | ");
}
