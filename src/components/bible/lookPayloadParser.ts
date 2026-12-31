import { CharacterCard, CharacterLookVariant } from "../../types/studio";

export function buildLookAiPrompts(
  charCard: CharacterCard,
  lookTitle: string,
  wardrobeHint: string
): { systemPrompt: string; userPrompt: string } {
  const systemPrompt = [
    "You are a senior film character designer and casting continuity director.",
    "Given a character's LOCKED base identity and a Look Type / short hint (in ANY language), generate complete production-ready look profile fields in pure English.",
    "STRICT RULES:",
    "1. NEVER change the character's base face, age, skin tone, or physical identity — only outfit, styling, demeanor, voice, props, and look-specific advantages/disadvantages.",
    "2. `positiveNotes` = Look Advantages / appealing traits highlighted in story & acting.",
    "3. `negativeNotes` = Look Disadvantages / vulnerable or dramatic drawbacks highlighted in story & acting (NEVER technical render artifacts like blurry/watermark/extra fingers).",
    "4. Respond with ONLY a valid JSON object containing these exact string keys: wardrobe, positiveNotes, negativeNotes, poseAction, voiceStyle, linkedProps.",
  ].join("\n");
  const userPrompt = [
    `Character Name: ${charCard.name || "Character"}`,
    charCard.ageBuild ? `Age & Build (LOCKED): ${charCard.ageBuild}` : "",
    charCard.visualSignature ? `Base Visual Signature (LOCKED): ${charCard.visualSignature}` : "",
    charCard.personality ? `Core Personality: ${charCard.personality}` : "",
    charCard.wardrobe ? `Base Default Wardrobe: ${charCard.wardrobe}` : "",
    `Look Type / Role: ${lookTitle || "Custom Look"}`,
    wardrobeHint ? `User Short Hint / Outfit Notes: ${wardrobeHint}` : "",
    "Return JSON only.",
  ].filter(Boolean).join("\n");
  return { systemPrompt, userPrompt };
}

export function cleanLlmLookOutput(raw: string): string {
  return (raw || "")
    .trim()
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();
}

export function parseLookPayload(text: string): Partial<CharacterLookVariant> | null {
  const firstBrace = text.indexOf("{");
  if (firstBrace !== -1) {
    let candidate = text.slice(firstBrace);
    const lastBrace = candidate.lastIndexOf("}");
    candidate = lastBrace !== -1 ? candidate.slice(0, lastBrace + 1) : candidate + "}";
    const repaired = candidate
      .replace(/,\s*([}\]])/g, "$1")
      .replace(/"((?:[^"\\]|\\.)*)"/g, (_m, inner: string) => {
        const fixed = inner
          .replace(/\r?\n/g, " ")
          .replace(/\t/g, " ")
          .replace(/[\u0000-\u001f]/g, " ");
        return `"${fixed}"`;
      });
    try {
      return JSON.parse(repaired) as Partial<CharacterLookVariant>;
    } catch {
      // fall through to key/value regex extraction
    }
  }
  const grab = (keys: string[]): string => {
    for (const k of keys) {
      const rxJson = new RegExp(`["']?${k}["']?\\s*[:=]\\s*"([^"]+)"`, "i");
      const mJson = text.match(rxJson);
      if (mJson?.[1]?.trim()) return mJson[1].trim();
      const rxLine = new RegExp(`^\\s*[-*]?\\s*${k}\\s*[:=]\\s*(.+)$`, "im");
      const mLine = text.match(rxLine);
      if (mLine?.[1]?.trim()) {
        return mLine[1].trim().replace(/^["']|["'],?$/g, "").trim();
      }
    }
    return "";
  };
  const wardrobe = grab(["wardrobe", "outfit", "dress", "costume"]);
  const positiveNotes = grab(["positiveNotes", "positive", "advantages", "strengths"]);
  const negativeNotes = grab(["negativeNotes", "negative", "disadvantages", "drawbacks"]);
  const poseAction = grab(["poseAction", "pose", "action", "behavior"]);
  const voiceStyle = grab(["voiceStyle", "voice", "tone"]);
  const linkedProps = grab(["linkedProps", "props", "items"]);
  if (wardrobe || positiveNotes || negativeNotes || poseAction || voiceStyle || linkedProps) {
    return { wardrobe, positiveNotes, negativeNotes, poseAction, voiceStyle, linkedProps };
  }
  return null;
}
