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
export function resolveEffectiveCharacter(
  card: CharacterCard,
  sceneDiv?: ShotDivision,
  shot?: StoryScene
): EffectiveCharacterLook {
  const shotOv = (shot?.lookOverride || "").trim();
  const sceneOv = (sceneDiv?.lookOverride || "").trim();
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

    lines.push(`### ${cleanHeading}`);
    lines.push(`- **Timecode:** \`${startTc} – ${endTc}\` (${dur}s)`);
    lines.push(`- **Location / Environment:** ${sc.location || audience.environment || "TBD"}`);
    lines.push(`- **Camera Move & Video Spec:** ${sc.cameraMove || "Slow Dolly In"} · 24fps · ${audience.format}`);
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
      .map((d) => (d.action?.trim() ? `${d.speaker}: ${d.action.trim()}` : ""))
      .filter(Boolean)
      .join("; ");
    const actionCue = dlgActions ? ` Acting beats: ${dlgActions}.` : "";
    const continuityLock = prevLbl
      ? ` Strict continuity lock: match character face, hair, wardrobe, props, room layout, time of day, lighting direction, and color grade from ${prevLbl} Last Frame.`
      : " Establish consistent character appearance, wardrobe, lighting direction, color grade, and set layout from Production Bible for all following shots.";

    const bibleMatch = getBibleMatchesForShot(sc, audience, shotDivisions);
    const hasInlineLock = /\[Bible Lock:/i.test(sc.visualPrompt || "");
    const liveBibleSuffix = !hasInlineLock && bibleMatch.lockClause ? ` ${bibleMatch.lockClause}` : "";
    const cleanedVisual = hasInlineLock
      ? (sc.visualPrompt || "").replace(/\s*\[Bible Lock:[\s\S]*?\]/gi, "").trim()
      : sc.visualPrompt;
    const effectiveBibleSuffix = bibleMatch.lockClause ? ` ${bibleMatch.lockClause}` : liveBibleSuffix;

    lines.push("**Image / Keyframe Prompt:**");
    lines.push("```text");
    lines.push(
      `${cleanedVisual}. Setting: ${sc.location}. Camera: ${sc.cameraMove}.${motionCue}${actionCue}${effectiveBibleSuffix}${continuityLock}`
    );
    lines.push("```");
    lines.push("");
    lines.push("**Video Generation Prompt (Image-to-Video):**");
    lines.push("```text");
    lines.push(
      `Animate keyframe smoothly over ${dur}s (${sc.cameraMove}). ${cleanedVisual}.${motionCue}${actionCue}${effectiveBibleSuffix} Natural physics, steady cinematic lighting, 24fps.${
        prevLbl ? ` Seamless transition from ${prevLbl} Last Frame with zero visual jump.` : ""
      }`
    );
    lines.push("```");
    lines.push("");
    lines.push("**Audio Cues (Music & SFX):**");
    lines.push(`- **Music / BGM Cue:** ${bgmMood} (${tone})`);
    lines.push(`- **SFX Cue:** ${sfxHint}`);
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
