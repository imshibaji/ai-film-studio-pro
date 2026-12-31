import { AudienceProfile, CharacterCard, ShotDivision, StoryScene } from "../types/studio";

function formatTimecode(totalSec: number): string {
  const mins = Math.floor(totalSec / 60);
  const secs = Math.round(totalSec % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export interface SceneShotLabel {
  sceneNum: number;
  localShotNum: number;
  label: string;
}

/** Stably sorts shots by parent scene group (Scene 1, Scene 2, ..., unassigned last), preserving relative order inside each scene. */
export function sortScenesByParentGroup(scenes: StoryScene[]): StoryScene[] {
  return scenes
    .map((scene, origIdx) => ({
      scene,
      origIdx,
      key: scene.shotNumber && scene.shotNumber >= 1 ? scene.shotNumber : 0,
    }))
    .sort((a, b) => {
      if (a.key === b.key) return a.origIdx - b.origIdx;
      if (a.key === 0) return 1;
      if (b.key === 0) return -1;
      return a.key - b.key;
    })
    .map((x) => x.scene);
}

/** Computes display-only sequential shot numbers grouped per parent scene (leaves DB sceneNumber untouched). */
export function computeSceneShotLabels(
  scenes: StoryScene[]
): Record<string, SceneShotLabel> {
  const counts: Record<number, number> = {};
  const map: Record<string, SceneShotLabel> = {};
  for (const sc of sortScenesByParentGroup(scenes)) {
    const sceneNum = sc.shotNumber && sc.shotNumber >= 1 ? sc.shotNumber : 1;
    counts[sceneNum] = (counts[sceneNum] || 0) + 1;
    const localShotNum = counts[sceneNum];
    map[sc.id] = {
      sceneNum,
      localShotNum,
      label: `Scene ${sceneNum} · Shot ${localShotNum}`,
    };
  }
  return map;
}

export interface EffectiveCharacterLook {
  name: string;
  identity: string;
  lookDescription: string;
  source: "shot" | "scene" | "global";
  summary: string;
}

/**
 * 3-tier character look resolution: Shot Override > Scene Override > Global Production Bible.
 * Always keeps face/age/identity (ageBuild) from Global Bible so the person stays identical.
 */
/**
 * Extracts only the look clause targeting `charName` when an override uses
 * character-scoped labels like "Piyali: ... | Ashok: ...".
 * Prevents one character's look override from contaminating another character.
 */
export function extractCharacterLookClause(overrideText: string, charName: string): string {
  const raw = (overrideText || "").trim();
  if (!raw) return "";
  const nameClean = (charName || "").trim().toLowerCase();
  if (!nameClean) return raw;
  const segments = raw
    .split(/\s*[|;]\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const labeled = segments.filter((s) => /^[A-Za-z][A-Za-z0-9\s.'-]{0,28}:\s*.+/.test(s));
  if (labeled.length === 0) {
    return raw;
  }
  const matched = labeled.find((s) => {
    const prefix = s.slice(0, s.indexOf(":")).trim().toLowerCase();
    return prefix === nameClean || prefix.includes(nameClean) || nameClean.includes(prefix);
  });
  return matched ? matched.slice(matched.indexOf(":") + 1).trim() : "";
}

export function resolveEffectiveCharacter(
  card: CharacterCard,
  sceneDiv?: ShotDivision,
  shot?: StoryScene
): EffectiveCharacterLook {
  const shotOv = extractCharacterLookClause(shot?.lookOverride || "", card.name);
  const sceneOv = extractCharacterLookClause(sceneDiv?.lookOverride || "", card.name);
  const identity = (card.ageBuild || "").trim();
  const globalLook = [card.wardrobe, card.visualSignature].filter(Boolean).join(", ");
  let source: "shot" | "scene" | "global" = "global";
  let lookDescription = globalLook;
  if (shotOv) {
    source = "shot";
    lookDescription = globalLook ? `${shotOv} (overrides default look; keep same face/hair)` : shotOv;
  } else if (sceneOv) {
    source = "scene";
    lookDescription = globalLook ? `${sceneOv} (scene look; keep same face/hair)` : sceneOv;
  }
  const parts = [card.name, identity, lookDescription].filter(Boolean);
  return {
    name: card.name,
    identity,
    lookDescription,
    source,
    summary: parts.join(", "),
  };
}

export interface BibleMatchSummary {
  characters: string[];
  environments: string[];
  props: string[];
  lockClause: string;
  overrideSource: "shot" | "scene" | "none";
}

/** Matches Production Bible Characters, Environments & Hero Props to a shot (respecting Scene/Shot overrides). */
export function getBibleMatchesForShot(
  sc: StoryScene,
  audience: AudienceProfile,
  shotDivisions: ShotDivision[] = []
): BibleMatchSummary {
  const titleLo = (sc.title || "").toLowerCase();
  const locLo = (sc.location || "").toLowerCase();
  const visLo = (sc.visualPrompt || "").toLowerCase();
  const speakersLo = sc.dialogues.map((d) => (d.speaker || "").toLowerCase());
  const dlgTextLo = sc.dialogues.map((d) => (d.text || "").toLowerCase()).join(" ");

  const matchedChars = (audience.characterCards || []).filter((c) => {
    const nm = (c.name || "").trim().toLowerCase();
    if (!nm) return false;
    return (
      speakersLo.some((sp) => sp.includes(nm)) ||
      titleLo.includes(nm) ||
      visLo.includes(nm)
    );
  });

  const matchedEnvs = (audience.environmentCards || []).filter((e) => {
    const nm = (e.name || "").trim().toLowerCase();
    if (!nm) return false;
    return locLo.includes(nm) || nm.includes(locLo) || titleLo.includes(nm);
  });

  const matchedCharNamesLo = matchedChars.map((c) => (c.name || "").trim().toLowerCase());
  const matchedProps = (audience.propCards || []).filter((p) => {
    const nm = (p.name || "").trim().toLowerCase();
    const ub = (p.usedBy || "").trim().toLowerCase();
    if (!nm) return false;
    return (
      titleLo.includes(nm) ||
      visLo.includes(nm) ||
      dlgTextLo.includes(nm) ||
      (ub.length > 0 && matchedCharNamesLo.some((cn) => ub.includes(cn) || cn.includes(ub)))
    );
  });

  const parentDiv = sc.shotNumber
    ? shotDivisions.find((d) => d.shotNumber === sc.shotNumber)
    : undefined;
  const overrideSource: "shot" | "scene" | "none" = (sc.lookOverride || "").trim()
    ? "shot"
    : (parentDiv?.lookOverride || "").trim()
    ? "scene"
    : "none";

  const parts: string[] = [];
  if (matchedChars.length > 0) {
    parts.push(
      `Cast: ${matchedChars
        .map((c) => resolveEffectiveCharacter(c, parentDiv, sc).summary)
        .join(" | ")}`
    );
  } else if (overrideSource !== "none") {
    const ovText = (overrideSource === "shot" ? sc.lookOverride : parentDiv?.lookOverride)?.trim() || "";
    if (ovText) parts.push(`Look Override (${overrideSource}): ${ovText}`);
  }
  if (matchedEnvs.length > 0) {
    parts.push(
      `Set: ${matchedEnvs
        .map((e) =>
          [e.name, e.timeOfDay, e.weatherMood, e.lightingDetails].filter(Boolean).join(", ")
        )
        .join(" | ")}`
    );
  }
  if (matchedProps.length > 0) {
    parts.push(
      `Props: ${matchedProps
        .map((p) => [p.name, p.materialColor, p.conditionEra].filter(Boolean).join(", "))
        .join(" | ")}`
    );
  }

  return {
    characters: matchedChars.map((c) => c.name).filter(Boolean),
    environments: matchedEnvs.map((e) => e.name).filter(Boolean),
    props: matchedProps.map((p) => p.name).filter(Boolean),
    lockClause: parts.length > 0 ? `[Bible Lock: ${parts.join(" ; ")}]` : "",
    overrideSource,
  };
}


/**
 * Expand pseudo-keyword chip tokens (e.g. "Look: Piyali (Bridal)", "Prop: Comfy Bed",
 * "Env: Bedroom", "Char: Ashok") into their FULL Production Bible details so image,
 * background, video, and LLM prompts receive the complete descriptions behind every chip.
 */
export function expandAttachedKeywords(
  keywords: string[],
  audience: AudienceProfile
): string[] {
  if (!keywords || keywords.length === 0) return [];
  const chars = audience.characterCards || [];
  const envs = audience.environmentCards || [];
  const props = audience.propCards || [];

  return keywords
    .map((raw) => raw.trim())
    .filter(Boolean)
    .map((kw) => {
      // 1. Look: <CharName> (<LookLabel>)
      const lookMatch = kw.match(/^Look:\s*(.+?)\s*\((.+?)\)\s*$/i);
      if (lookMatch) {
        const chName = lookMatch[1].trim().toLowerCase();
        const lkName = lookMatch[2].trim().toLowerCase();
        const ch = chars.find((c) => (c.name || "").trim().toLowerCase() === chName);
        if (ch) {
          const lk = (ch.looks || []).find(
            (l) => (l.label || "").trim().toLowerCase() === lkName
          );
          if (lk) {
            const parts: string[] = [];
            if ((lk.wardrobe || "").trim()) parts.push(lk.wardrobe.trim());
            const baseId = [ch.ageBuild, ch.visualSignature]
              .map((x) => (x || "").trim())
              .filter(Boolean)
              .join(", ");
            if (baseId) parts.push(`Identity LOCKED: ${baseId}`);
            if ((lk.positiveNotes || "").trim()) parts.push(`Positive: ${lk.positiveNotes!.trim()}`);
            if ((lk.negativeNotes || "").trim()) parts.push(`Negative/Drawbacks: ${lk.negativeNotes!.trim()}`);
            if ((lk.poseAction || "").trim()) parts.push(`Pose/Action: ${lk.poseAction!.trim()}`);
            if ((lk.voiceStyle || "").trim()) parts.push(`Voice: ${lk.voiceStyle!.trim()}`);
            if ((lk.linkedProps || "").trim()) parts.push(`Linked Props: ${lk.linkedProps!.trim()}`);
            if (parts.length > 0) return `${kw} — ${parts.join(" | ")}`;
          }
        }
        return kw;
      }

      // 2. Char: <CharName>
      const charMatch = kw.match(/^Char(?:acter)?:\s*(.+?)\s*$/i);
      if (charMatch) {
        const chName = charMatch[1].trim().toLowerCase();
        const ch = chars.find((c) => (c.name || "").trim().toLowerCase() === chName);
        if (ch) {
          const parts = [
            ch.ageBuild,
            ch.visualSignature,
            ch.wardrobe ? `Default Wardrobe: ${ch.wardrobe}` : "",
            ch.personality ? `Personality: ${ch.personality}` : "",
          ]
            .map((x) => (x || "").trim())
            .filter(Boolean);
          if (parts.length > 0) return `${kw} — ${parts.join(" | ")}`;
        }
        return kw;
      }

      // 3. Env: <EnvName>
      const envMatch = kw.match(/^Env(?:ironment)?:\s*(.+?)\s*$/i);
      if (envMatch) {
        const evName = envMatch[1].trim().toLowerCase();
        const ev = envs.find((e) => (e.name || "").trim().toLowerCase() === evName);
        if (ev) {
          const parts = [ev.timeOfDay, ev.weatherMood, ev.lightingDetails]
            .map((x) => (x || "").trim())
            .filter(Boolean);
          if (parts.length > 0) return `${kw} — ${parts.join(" | ")}`;
        }
        return kw;
      }

      // 4. Prop: <PropName>
      const propMatch = kw.match(/^Prop:\s*(.+?)\s*$/i);
      if (propMatch) {
        const prName = propMatch[1].trim().toLowerCase();
        const pr = props.find((p) => (p.name || "").trim().toLowerCase() === prName);
        if (pr) {
          const parts = [
            pr.materialColor,
            pr.conditionEra,
            pr.usedBy ? `Used by: ${pr.usedBy}` : "",
          ]
            .map((x) => (x || "").trim())
            .filter(Boolean);
          if (parts.length > 0) return `${kw} — ${parts.join(" | ")}`;
        }
        return kw;
      }

      return kw;
    });
}


/**
 * Scan ANY prompt string (Story Book, Comic, Image, Audio, Video) for inline pseudo-keyword
 * tokens ("Look: Char (Label)", "Char: Name", "Env: Name", "Prop: Name") and automatically
 * append their FULL Production Bible details (deduplicated) so existing prompts that already
 * contain short keyword tokens automatically carry the complete data behind them.
 */
export function expandInlineKeywordTokens(
  text: string,
  audience?: AudienceProfile,
  extraKeywords?: string[]
): string {
  if (!audience) return text;
  const found = new Set<string>(extraKeywords || []);
  const src = text || "";

  // Match Look: Name (Label)
  for (const m of src.matchAll(/\bLook:\s*([^,\n|.;]+?\([^)\n]+\))/gi)) {
    found.add(`Look: ${m[1].trim()}`);
  }
  // Match Prop: Name
  for (const m of src.matchAll(/\bProp:\s*([^,\n|.;—]+)/gi)) {
    const nm = m[1].trim();
    if (nm) found.add(`Prop: ${nm}`);
  }
  // Match Env: Name / Environment: Name
  for (const m of src.matchAll(/\b(?:Env|Environment):\s*([^,\n|.;—]+)/gi)) {
    const nm = m[1].trim();
    if (nm) found.add(`Env: ${nm}`);
  }
  // Match Char: Name / Character: Name
  for (const m of src.matchAll(/\b(?:Char|Character):\s*([^,\n|.;—]+)/gi)) {
    const nm = m[1].trim();
    if (nm) found.add(`Char: ${nm}`);
  }

  if (found.size === 0) return text;
  const expanded = expandAttachedKeywords(Array.from(found), audience).filter(
    (line) => line.includes(" — ")
  );
  if (expanded.length === 0) return text;

  const missing = expanded.filter((line) => !src.includes(line));
  if (missing.length === 0) return text;

  return `${src}\n\n[Expanded Production Bible Details from Keywords — translate any non-English words literally into pure English for visual/image/video prompts]: ${missing.join(" || ")}`;
}

export function buildDetailedStoryboardMarkdown(
  scenes: StoryScene[],
  audience: AudienceProfile,
  shotDivisions: ShotDivision[] = []
): string {
  const totalSec = scenes.reduce((sum, s) => sum + (s.durationSec || 5), 0);
  const title = audience.productName || audience.brandName || "Untitled AI Film";
  const lang = (audience.storyLanguage || "en").toUpperCase();
  const tone = audience.tone || "Cinematic";

  const speakers = Array.from(
    new Set(scenes.flatMap((s) => s.dialogues.map((d) => d.speaker).filter(Boolean)))
  );

  const lines: string[] = [
    `# ${title} — Master Storyboard & Production Blueprint`,
    "",
    `> Generated by **AI Film Studio Pro** · Total Runtime: **${formatTimecode(totalSec)} (${totalSec}s)** · Shots: **${scenes.length}** · Language: **${lang}**`,
    "",
    "## Project Overview",
    `- **Genre / Tone:** ${audience.filmGenre || "Cinematic Drama"} · ${tone}`,
    `- **Language:** ${lang}`,
    `- **Format:** ${audience.format}`,
    `- **Characters (${audience.characterCount || 2}):** ${audience.charactersSummary || "Lead & Supporting Cast"}`,
    `- **Environment / World:** ${audience.environment || "Atmospheric cinematic setting"}`,
    `- **Logline / Overview:** ${audience.storyOverview || audience.campaignGoal || "—"}`,
    `- **Basic Plot Flow:** ${audience.plotFlow || "Act 1 Setup → Act 2 Conflict → Act 3 Climax → Resolution"}`,
  ];


  lines.push("", "---", "", "## Shot-by-Shot Storyboard & Prompts", "");

  const orderedScenes = sortScenesByParentGroup(scenes);
  const sfxTableRows: string[] = [];
  const shotLabels = computeSceneShotLabels(orderedScenes);
  let cursor = 0;
  let lastRenderedSceneNum: number | null = null;

  orderedScenes.forEach((sc, idx) => {
    const dur = sc.durationSec || 5;
    const startTc = formatTimecode(cursor);
    const endTc = formatTimecode(cursor + dur);
    cursor += dur;

    const bgmMood =
      idx === 0
        ? "Soft atmospheric intro rise"
        : idx === orderedScenes.length - 1
        ? "Emotional resolution theme with gentle tail fade"
        : "Building cinematic underscore matching story tension";

    const sfxHint = `Ambient environment tone & movement foley matching ${sc.location || "scene"}`;
    const lbl = shotLabels[sc.id] || {
      sceneNum: sc.shotNumber || 1,
      localShotNum: sc.sceneNumber,
      label: `Scene ${sc.shotNumber || 1} · Shot ${sc.sceneNumber}`,
    };
    const strippedTitle = sc.title.trim().replace(/^Scene\s+\d+\s*[·\-:]\s*Shot\s+\d+\s*[:\-–—]?\s*/i, "");
    const cleanHeading = strippedTitle
      ? `${lbl.label}: ${strippedTitle}`
      : lbl.label;
    const shortTag = lbl.label;
    sfxTableRows.push(
      `| ${shortTag} | \`${startTc}–${endTc}\` | ${sfxHint} | -18 dB |`
    );

    const parentDiv =
      sc.shotNumber && sc.shotNumber >= 1
        ? shotDivisions.find((d) => d.shotNumber === sc.shotNumber)
        : undefined;
    const shotLook = (sc.lookOverride || "").trim();
    const sceneLook = (parentDiv?.lookOverride || "").trim();
    const lookDetail = shotLook
      ? `${shotLook} *(Shot Override)*`
      : sceneLook
      ? `${sceneLook} *(Scene Look)*`
      : "Default (Inherited from Global Production Bible)";
    const motionDetail = (sc.characterMotion || "").trim() || "Default natural acting & pose";

    if (lastRenderedSceneNum !== lbl.sceneNum) {
      lastRenderedSceneNum = lbl.sceneNum;
      const scTitle = (parentDiv?.act || "").trim();
      lines.push(
        scTitle
          ? `## Scene ${lbl.sceneNum}: ${scTitle}`
          : `## Scene ${lbl.sceneNum}`
      );
      if ((parentDiv?.sceneDetails || "").trim()) {
        lines.push(`- **Scene Details:** ${(parentDiv?.sceneDetails || "").trim()}`);
      }
      if ((parentDiv?.lookOverride || "").trim()) {
        lines.push(`- **Scene Look:** ${(parentDiv?.lookOverride || "").trim()}`);
      }
      if ((parentDiv?.attachedKeywords || []).length > 0) {
        lines.push(`- **Scene Tags / Props:** ${(parentDiv?.attachedKeywords || []).join(", ")}`);
      }
      lines.push("");
    }
    lines.push(`### ${cleanHeading}`);
    if ((parentDiv?.sceneDetails || "").trim()) {
      lines.push(`- **Scene Details:** ${(parentDiv?.sceneDetails || "").trim()}`);
    }
    if ((parentDiv?.lookOverride || "").trim()) {
      lines.push(`- **Scene Look:** ${(parentDiv?.lookOverride || "").trim()}`);
    }
    if ((sc.shotDetails || "").trim()) {
      lines.push(`- **Shot Details:** ${(sc.shotDetails || "").trim()}`);
    }
    const mergedKeywords = Array.from(new Set([...(parentDiv?.attachedKeywords || []), ...(sc.attachedKeywords || [])]));
    const expandedKeywords = expandAttachedKeywords(mergedKeywords, audience);
    if (mergedKeywords.length > 0) {
      lines.push(`- **Attached Keywords:** ${mergedKeywords.join(", ")}`);
      lines.push(`- **Attached Keyword Details (Used in Prompts):** ${expandedKeywords.join(" || ")}`);
    }
    lines.push(`- **Timecode:** \`${startTc} – ${endTc}\` (${dur}s)`);
    lines.push(`- **Location / Environment:** ${sc.location || audience.environment || "TBD"}`);
    lines.push(`- **Camera Move & Video Spec:** ${sc.cameraMove || "Slow Dolly In"} · 24fps · ${audience.format}`);
    lines.push(`- **Character Motion / Acting / Pose:** ${motionDetail}`);
    lines.push(`- **Look / Wardrobe:** ${lookDetail}`);
    lines.push(
      `- **Continuity Hook:** ${
        idx === 0
          ? "Opening establishing frame (use Character Sheet + Background Plate)"
          : `Match color grade, subject pose & lighting from **${shotLabels[orderedScenes[idx - 1].id]?.label || `Scene ${orderedScenes[idx - 1].shotNumber || 1} · Shot ${orderedScenes[idx - 1].sceneNumber}`} Last Frame**`
      }`
    );
    lines.push("");
    const motionCue = sc.characterMotion?.trim() ? ` Character motion & pose: ${sc.characterMotion.trim()}.` : "";
    const prevLbl =
      idx > 0
        ? shotLabels[orderedScenes[idx - 1].id]?.label ||
          `Scene ${orderedScenes[idx - 1].shotNumber || 1} · Shot ${orderedScenes[idx - 1].sceneNumber}`
        : "";
    const dlgActions = sc.dialogues
      .map((d) => {
        const who = `${d.speaker}${d.lookLabel?.trim() ? ` [${d.lookLabel.trim()}]` : ""}`;
        if (d.action?.trim()) return `${who}: ${d.action.trim()}`;
        if (d.lookLabel?.trim()) return `${who}`;
        return "";
      })
      .filter(Boolean)
      .join("; ");
    const actionCue = dlgActions ? ` Acting beats: ${dlgActions}.` : "";
    const faceLock = " Direct literal fidelity: render ONLY the exact specified props, keywords, background/environment details, and actions as translated literally into English (zero invented additions or changes). Identity lock: keep exact same face, facial structure, eyes, skin tone, age, build, and hair from base Character Sheet even when outfit/look changes. Express BOTH look advantages and look disadvantages/negative traits in pose, expression, and mood (separate from graphical render negative_prompt).";
    const continuityLock = (prevLbl
      ? ` Strict continuity lock: match character face, hair, props, room layout, time of day, lighting direction, and color grade from ${prevLbl} Last Frame (use fixed Background Plate).`
      : " Establish consistent character face/identity, background plate, lighting direction, color grade, and set layout from Production Bible for all following shots.") + faceLock;

    const bibleMatch = getBibleMatchesForShot(sc, audience, shotDivisions);
    const hasInlineLock = /\[Bible Lock:/i.test(sc.visualPrompt || "");
    const liveBibleSuffix = !hasInlineLock && bibleMatch.lockClause ? ` ${bibleMatch.lockClause}` : "";
    const cleanedVisual = hasInlineLock
      ? (sc.visualPrompt || "").replace(/\s*\[Bible Lock:[\s\S]*?\]/gi, "").trim()
      : sc.visualPrompt;
    const effectiveBibleSuffix = bibleMatch.lockClause ? ` ${bibleMatch.lockClause}` : liveBibleSuffix;

    const rawSceneDetails = (parentDiv?.sceneDetails || "").trim();
    const isAsciiSceneDetails = rawSceneDetails.length > 0 && /^[\x20-\x7E\r\n\t]+$/.test(rawSceneDetails);
    const sceneDetailsCue =
      isAsciiSceneDetails && !cleanedVisual.toLowerCase().includes(rawSceneDetails.toLowerCase().slice(0, 28))
        ? ` Scene context: ${rawSceneDetails.replace(/[.]+$/, "")}.`
        : "";
    const rawShotDetails = (sc.shotDetails || "").trim();
    const isAsciiDetails = rawShotDetails.length > 0 && /^[\x20-\x7E\r\n\t]+$/.test(rawShotDetails);
    const detailsCue =
      sceneDetailsCue +
      (isAsciiDetails && !cleanedVisual.toLowerCase().includes(rawShotDetails.toLowerCase().slice(0, 28))
        ? ` Shot beat: ${rawShotDetails.replace(/[.]+$/, "")}.`
        : "");

    lines.push("**Image / Keyframe Prompt:**");
    lines.push("```text");
    const kwCue = expandedKeywords.length > 0 ? ` Attached keyword details (render literally): ${expandedKeywords.join(" || ")}.` : "";
    lines.push(
      `${cleanedVisual}.${detailsCue}${kwCue} Setting: ${sc.location}. Camera: ${sc.cameraMove}.${motionCue}${actionCue}${effectiveBibleSuffix}${continuityLock}`
    );
    lines.push("```");
    lines.push("");
    lines.push("**Video Generation Prompt (Image-to-Video):**");
    lines.push("```text");
    lines.push(
      `Animate keyframe smoothly over ${dur}s (${sc.cameraMove}). ${cleanedVisual}.${detailsCue}${kwCue}${motionCue}${actionCue}${effectiveBibleSuffix} Natural physics, steady cinematic lighting, 24fps.${
        prevLbl ? ` Seamless transition from ${prevLbl} Last Frame with zero visual jump.` : ""
      }`
    );
    lines.push("```");
    lines.push("");
    lines.push("**Audio Cues (Music & SFX):**");
    lines.push(`- **Music / BGM Cue:** ${bgmMood} (${tone})`);
    lines.push(`- **SFX Cue:** ${sfxHint}${mergedKeywords.length > 0 ? ` (ground ambience/foley for: ${mergedKeywords.join(", ")})` : ""}`);
    lines.push("");
    lines.push("**Dialogue Box:**");
    if (sc.dialogues.length === 0) {
      lines.push("- *(Visual / silent beat — no dialogue)*");
    } else {
      sc.dialogues.forEach((d) => {
        const dLang = (d.language || audience.storyLanguage || "en").toUpperCase();
        lines.push(`- **${d.speaker}** *(${d.emotion})* \`[${dLang}]\`: "${d.text}"`);
      });
    }
    lines.push("", "---", "");
  });

  // Always include a complete Audio Generation Guide in every storyboard
  lines.push("## Audio Generation Guide (Voice, BGM & SFX)", "");
  lines.push("### 1. Voiceover & Dialogue Direction");
  lines.push(`- **Primary Language:** ${lang} · **Recommended Engines:** ElevenLabs, Cartesia Sonic, Gemini TTS, or local Piper/Kokoro`);
  lines.push(`- **Cast Voices Needed:** ${speakers.length > 0 ? speakers.join(", ") : "Narrator (warm cinematic tone)"}`);
  lines.push("- **Recording Specs:** `48 kHz · 24-bit WAV · Mono dry stems` (no reverb baked in so you can mix cleanly in Timeline)");
  lines.push("");
  lines.push("### 2. Background Music (BGM) Prompt — Suno / Udio / ElevenLabs Music");
  lines.push("```text");
  lines.push(
    `Original ${tone.toLowerCase()} instrumental score for "${title}" (${formatTimecode(totalSec)} total). Dynamic arc: soft atmospheric intro, escalating emotional mid-section, crisp climax, clean resolved ending. No vocals, studio cinematic mix, 48kHz WAV.`
  );
  lines.push("```");
  lines.push("");
  lines.push("### 3. Shot-by-Shot SFX Cue Sheet");
  lines.push("| Scene | Timecode | SFX / Foley Prompt | Target Level |");
  lines.push("| --- | --- | --- | --- |");
  lines.push(...sfxTableRows);
  lines.push("");
  lines.push("### 4. Mixing & Mastering Checklist");
  lines.push("1. **Dialogue / Voiceover (`A1`):** Peak around `-6 dB`, apply subtle compressor + high-pass filter at `80 Hz`.");
  lines.push("2. **BGM Score (`A2`):** Keep between `-18 dB` and `-22 dB` under speech; use sidechain ducking (`-6 dB`) during dialogue.");
  lines.push("3. **SFX & Ambience (`A3`):** Blend naturally at `-18 dB` to `-24 dB` with `0.3s` crossfades between scenes.");
  lines.push("4. **Final Master Target:** `-14 LUFS` integrated loudness for YouTube / Reels / Web playback.");
  lines.push("");

  return lines.join("\n");
}

/**
 * Smart cinematic shot duration estimator (in seconds).
 * Accounts for dialogue word count, language speaking pace (BN/HI vs EN),
 * emotion pauses, acting beats, and camera/visual establishing floor.
 */
export function estimateShotDurationSec(scene: StoryScene): number {
  const dialogues = scene.dialogues || [];
  let dialogueSec = 0;
  for (const d of dialogues) {
    const text = (d.text || "").trim();
    if (!text) continue;
    const words = text.split(/\s+/).filter(Boolean).length;
    const lang = d.language || "en";
    const wps = lang === "bn" || lang === "hi" ? 1.85 : 2.35;
    const pause = 0.65;
    const emotionLow = (d.emotion || "").toLowerCase();
    const slowBeat = /(whisper|intimate|tense|emotional|sad|slow|dramatic|hesitant|soft|introspective|shy|dreamy|romantic)/.test(emotionLow) ? 0.5 : 0;
    const actionBeat = (d.action || "").trim() ? 0.45 : 0;
    dialogueSec += words / wps + pause + slowBeat + actionBeat;
  }

  const camLow = (scene.cameraMove || "").toLowerCase();
  const visLow = `${scene.title || ""} ${scene.visualPrompt || ""} ${scene.characterMotion || ""}`.toLowerCase();
  let visualSec = 2.5;
  if (/(establishing|wide|aerial|drone|flyover|pan|tracking|dolly|crane|montage|reveal|transition|skyline|slow)/.test(`${camLow} ${visLow}`)) {
    visualSec += 1.5;
  }
  if ((scene.characterMotion || "").trim().length > 25) {
    visualSec += 0.8;
  }
  if (/(close-up|extreme|insert|detail|reaction)/.test(`${camLow} ${visLow}`) && dialogueSec === 0) {
    visualSec = Math.max(2.5, visualSec - 0.5);
  }

  const raw = dialogueSec > 0 ? Math.max(visualSec, dialogueSec + 1.0) : visualSec;
  const rounded = Math.round(raw * 2) / 2;
  return Math.max(2, Math.min(60, rounded));
}

export function formatMmSs(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

/**
 * Recomputes every Scene Division's total durationSec, shot count, and sequential
 * MM:SS - MM:SS timecode from its child Story Studio shots.
 */
export function recomputeShotDivisionsTiming(
  divisions: ShotDivision[],
  scenes: StoryScene[]
): ShotDivision[] {
  let cursor = 0;
  return divisions.map((div) => {
    const groupShots = scenes.filter((s) => s.shotNumber === div.shotNumber);
    const totalDur =
      groupShots.length > 0
        ? Math.round(groupShots.reduce((sum, s) => sum + (Number(s.durationSec) || 0), 0) * 2) / 2
        : Number(div.durationSec) || 0;
    const start = cursor;
    const end = cursor + totalDur;
    cursor = end;
    return {
      ...div,
      durationSec: Math.round(totalDur),
      suggestedScenes: groupShots.length > 0 ? groupShots.length : div.suggestedScenes,
      timecode: `${formatMmSs(start)} - ${formatMmSs(end)}`,
    };
  });
}
