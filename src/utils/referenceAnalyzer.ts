import { ApiProviderConfig } from "../types/studio";
import {
  FilmConceptFromRefs,
  ReferenceAnalysis,
  ReferenceItem,
} from "../types/references";
import { extractJsonObject, generateWithLlm, grabJsonStringArray, grabJsonStringField } from "./llm";
import { joinPath } from "./referenceStorage";
import {
  isTauriRuntime,
  listProjectTree,
  probeMediaFile,
  runFfmpegScript,
} from "./tauri";

export function findBestLlmProvider(
  providers: ApiProviderConfig[],
  preferredProviderId?: string,
  preferredModelId?: string
): ApiProviderConfig | null {
  if (preferredProviderId) {
    const picked = providers.find((p) => p.id === preferredProviderId && p.enabled);
    if (picked) {
      const m = (preferredModelId || picked.model || "").trim();
      if (m) return { ...picked, model: m };
    }
  }
  const enabled = providers.filter((p) => p.enabled && p.model?.trim());
  const llmPool = enabled.filter((p) => p.category === "llm");
  const pool = llmPool.length > 0 ? llmPool : enabled;
  // Prefer free/local or providers with a configured API key
  const ready = pool.find(
    (p) => p.tier === "free_local" || Boolean(p.apiKey?.trim()) || /ollama|lmstudio|local/i.test(p.id + p.name)
  );
  return ready || pool[0] || null;
}

/**
 * Probes media metadata (resolution, duration, fps, codec) via Rust FFprobe when running in Tauri.
 */
export async function probeReferenceMedia(item: ReferenceItem): Promise<ReferenceItem> {
  if (!isTauriRuntime() || !item.diskPath || item.group === "text") return item;
  try {
    const info = await probeMediaFile(item.diskPath);
    return {
      ...item,
      meta: {
        ...item.meta,
        width: info.width || item.meta?.width,
        height: info.height || item.meta?.height,
        durationSec: info.duration_sec || item.meta?.durationSec,
        fps: info.fps || item.meta?.fps,
        codec: info.video_codec || info.audio_codec || item.meta?.codec,
        sizeBytes: info.size_bytes || item.meta?.sizeBytes,
      },
      updatedAt: new Date().toISOString(),
    };
  } catch {
    return item;
  }
}

/**
 * Extracts evenly spaced keyframes from a video reference using built-in FFmpeg.
 */
export async function extractVideoKeyframes(
  item: ReferenceItem,
  projectPath: string,
  maxFrames = 6
): Promise<string[]> {
  if (!isTauriRuntime() || !item.diskPath || item.group !== "video") {
    throw new Error("Video keyframe extraction requires Tauri desktop runtime and a local video file.");
  }
  const outDirRel = `09_references/extracted_frames/${item.id}`;
  const outDir = joinPath(projectPath, outDirRel);
  const dur = Math.max(item.meta?.durationSec || 12, 2);
  const interval = Math.max(dur / maxFrames, 1);
  const fpsExpr = `fps=1/${interval.toFixed(2)}`;
  const pattern = joinPath(outDir, "frame_%02d.jpg");

  const safeOutDir = outDir.replace(/"/g, '\\"');
  const safeInput = item.diskPath.replace(/"/g, '\\"');
  const safeOut = pattern.replace(/"/g, '\\"');
  const script = [
    `mkdir -p "${safeOutDir}"`,
    `ffmpeg -y -i "${safeInput}" -vf "${fpsExpr},scale=960:-1" -frames:v ${maxFrames} -q:v 3 "${safeOut}"`,
  ].join("\n");
  const res = await runFfmpegScript(script, projectPath);
  if (!res.success && res.exit_code !== 0) {
    throw new Error(res.stderr || "FFmpeg keyframe extraction failed.");
  }

  const tree = await listProjectTree(outDir).catch(() => []);
  return tree
    .filter((n) => !n.is_dir && /\.(jpe?g|png|webp)$/i.test(n.name))
    .map((n) => n.path)
    .sort();
}

/**
 * Analyzes a single reference item using the active LLM provider and returns structured English prompt tokens.
 */

async function toCompactJpegDataUrl(src: string, maxDim = 1024): Promise<string | null> {
  if (!src) return null;
  if (src.startsWith("data:image/") && src.length < 400_000) return src;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(src.startsWith("data:image/") ? src : null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || 512) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 512) * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(src.startsWith("data:image/") ? src : null);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch {
        resolve(src.startsWith("data:image/") ? src : null);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(src.startsWith("data:image/") ? src : null);
    };
    img.src = src;
  });
}

async function loadReferenceImageDataUrls(item: ReferenceItem): Promise<string[]> {
  const candidates: string[] = [];
  if (item.group === "image") {
    if (item.previewUrl) candidates.push(item.previewUrl);
  } else if (item.group === "video" && Array.isArray(item.extractedFrames) && item.extractedFrames.length > 0) {
    // Send up to 3 extracted keyframes/snapshots so local vision models stay fast
    const frames = item.extractedFrames;
    const picked = frames.length <= 3 ? frames : [frames[0], frames[Math.floor(frames.length / 2)], frames[frames.length - 1]];
    for (const fp of picked) {
      if (fp.startsWith("data:image/") || fp.startsWith("http")) candidates.push(fp);
    }
  }
  const out: string[] = [];
  for (const c of candidates) {
    const dataUrl = await toCompactJpegDataUrl(c);
    if (dataUrl) out.push(dataUrl);
  }
  return out;
}

export async function analyzeReferenceItem(
  item: ReferenceItem,
  providers: ApiProviderConfig[],
  onStatus?: (msg: string) => void,
  directLiteralMode = true,
  preferredProviderId?: string,
  preferredModelId?: string
): Promise<ReferenceAnalysis> {
  const provider = findBestLlmProvider(providers, preferredProviderId, preferredModelId);
  if (!provider) {
    throw new Error("No active LLM provider found in API Hub. Enable an LLM provider first.");
  }

  onStatus?.(`Analyzing ${item.group} reference "${item.name}" via ${provider.name}...`);

  const metaSummary = [
    item.meta?.width && item.meta?.height ? `Resolution: ${item.meta.width}x${item.meta.height}` : "",
    item.meta?.durationSec ? `Duration: ${item.meta.durationSec.toFixed(1)}s` : "",
    item.meta?.fps ? `FPS: ${item.meta.fps.toFixed(1)}` : "",
    item.meta?.codec ? `Codec: ${item.meta.codec}` : "",
    item.extractedFrames?.length ? `Extracted Keyframes: ${item.extractedFrames.length}` : "",
  ]
    .filter(Boolean)
    .join(" | ");

  const systemPrompt = `You are an elite AI Film Director, Cinematographer, Costume Designer, and Reference Analyst.
Analyze the provided film production reference deeply and exhaustively. Produce a comprehensive, precision-grade breakdown containing:
- Every visual, atmospheric, fabric, lighting, texture, and storytelling keyword.
- Granular motion-by-string directives (camera path, lens rack focus, micro-body movement, fabric/hair physics, environmental motion, pacing rhythm).
- Complete Character Look Variant field values so a costume/character sheet can be auto-filled directly from this reference.
Output ONLY valid JSON (no markdown fences).
IMPORTANT RULE (Direct Literal Translation Lock): "detailedReport", "englishPromptTokens", "keywords", "motionStrings", "visualStyle", "lightingSpec", "cameraMoves", "subjectDetails", "audioCharacteristics", "pacingNotes", and ALL fields inside "characterLookDraft" MUST be written in pure, concrete, production-ready ENGLISH.
IMPORTANT SEPARATION RULE: Inside "characterLookDraft", "negativeNotes" means look disadvantages / narrative & emotional constraints (e.g., fragile, restrictive movement, draws unwanted attention), NOT graphical image artifacts like "blurry, extra fingers".${
    directLiteralMode
      ? `
CRITICAL DIRECT LITERAL MODE (UNFILTERED FACTUAL DESCRIPTION):
- Describe EXACTLY what is visually present in the image/frames directly, literally, and objectively in plain, concrete English — word for word, to the point.
- Do NOT use euphemisms, vague metaphors, softening, censorship, or moralizing commentary. Name visible body state, attire or lack of attire, restraints/props, poses, contact, expressions, and framing accurately and matter-of-factly.
- Preserve the exact literal terminology directly inside "detailedReport", "subjectDetails", "englishPromptTokens", "keywords", "characterLookDraft", and ALL "studioBriefs" ("imageGen", "audioGen", "videoGen") without sanitizing or rewriting.`
      : ""
  }`;

  const userPrompt = `Reference Name: ${item.name}
Group: ${item.group}
Assigned Role: ${item.role}
Influence Weight: ${Math.round(item.weight * 100)}%
Metadata: ${metaSummary || "N/A"}
User Notes / Description: ${item.userNotes || "(none provided)"}
${item.group === "text" && item.textContent ? `Text Content:\n${item.textContent.slice(0, 10000)}` : ""}

Return strictly this JSON schema with rich, specific details (never leave arrays sparse or fields generic):
{
  "summary": "3-5 sentence thorough breakdown of this reference and how it anchors visual/audio/story direction",
  "detailedReport": "Comprehensive multi-paragraph director-grade analysis covering composition, framing, texture/surface details, lighting geometry, color grading, motion dynamics, wardrobe/fabric physics, props, audio/voice texture, and continuity constraints",
  "englishPromptTokens": "exhaustive comma-separated pure literal English prompt tokens ready for direct injection into AI image/video/audio generators",
  "keywords": ["15 to 25 granular individual keywords covering style, texture, fabric, lighting, mood, lens, era, environment, posture, emotion"],
  "motionStrings": ["6 to 12 exact motion-by-string directives describing camera speed/path, rack focus, body gestures, eye movement, hair/fabric drift, ambient particle motion, cut timing"],
  "moodTone": "concise mood & emotional tone label",
  "visualStyle": "concrete art/cinematography style in English",
  "lightingSpec": "key/fill/rim direction, contrast ratio, color temperature (Kelvin), shadow hardness, practicals in English",
  "colorPalette": ["#hex1", "#hex2", "#hex3", "#hex4", "#hex5"],
  "cameraMoves": ["specific camera move 1", "camera move 2", "camera move 3", "camera move 4"],
  "subjectDetails": "detailed subject anatomy/age/wardrobe/fabric/jewelry/hair/makeup/prop cues in English",
  "audioCharacteristics": "voice timbre, pitch, pace, breath, emotional cadence, BGM instrumentation/BPM, SFX ambience in English",
  "pacingNotes": "exact cut rhythm, average shot duration, hold beats & transition advice in English",
  "scriptNotes": "tone-of-voice, subtext, dialogue cadence & narrative guidelines",
  "continuityRules": ["specific continuity rule 1", "rule 2", "rule 3", "rule 4"],
  "characterLookDraft": {
    "label": "Concise 2-4 word Look Variant name (e.g., Bridal Red Gold, Rainy Night Noir, Casual Linen Day)",
    "wardrobe": "Complete English wardrobe description: garment type, fabric weave, color, embroidery/pattern, fit, layering, footwear, hair, makeup, jewelry",
    "positiveNotes": "Look advantages & strong visual/storytelling traits (confidence, elegance, warmth, mobility, status cue)",
    "negativeNotes": "Look disadvantages or emotional/narrative constraints (NOT graphical artifacts like blurry; e.g., heavy restrictive drape, intimidating aura, vulnerable silhouette)",
    "poseAction": "Concrete posture, spine angle, hand gestures, gaze direction, micro-expression, movement style",
    "voiceStyle": "Voice timbre, speaking speed, volume, warmth/sharpness, breathiness matching this look",
    "linkedProps": "Comma-separated props and hero accessories paired with this look"
  },
  "environmentDraft": {
    "name": "Environment / Location name in English",
    "timeOfDay": "e.g., Golden Hour Sunset, Deep Rainy Night 10 PM, Soft Overcast Morning",
    "weatherMood": "e.g., Humid monsoon mist, warm festive intimacy, cold neon solitude",
    "lightingDetails": "Key/fill/rim direction, practical lamps, Kelvin color temp, shadows"
  },
  "propDraft": {
    "name": "Hero Prop name in English (or primary featured object)",
    "materialColor": "Exact material, finish, color, texture, size",
    "conditionEra": "Age, wear, patina, era (e.g., polished modern, worn 1990s brass)",
    "usedBy": "Character role or how it is held/used in scene"
  },
  "studioBriefs": {
    "imageGen": {
      "prompt": "Ready-to-paste pure English Image Generation prompt",
      "negativePrompt": "Graphical exclusions only (blurry, watermark, distorted hands, extra limbs, low res)",
      "stylePreset": "e.g., 35mm Cinema Photoreal, High-Contrast Noir, Indian Period Drama Cinema",
      "lighting": "e.g., Golden Hour Warm, Sodium Vapor Night Fog, Moody Rim Lighting",
      "camera": "e.g., 35mm Anamorphic, 50mm Prime Portrait, 85mm Shallow DOF"
    },
    "audioGen": {
      "voiceProfile": "Voice timbre, pitch, emotion, breath, delivery pace",
      "bgmMood": "Instrumentation, genre, mood, chord feel",
      "sfxAmbience": "Layer-by-layer ambient & foley sound effects",
      "tempoPace": "BPM estimate or speech words-per-minute pacing"
    },
    "videoGen": {
      "motionPrompt": "Complete English Image-to-Video / Text-to-Video motion prompt",
      "cameraDirection": "Dolly, pan, tilt, handheld shake, lens rack focus",
      "shotPacing": "Shot duration, beat hold, cut energy",
      "transitionStyle": "Hard cut, match cut, slow dissolve, whip pan"
    }
  },
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5", "tag6"]
}`;

  const imageDataUrls = await loadReferenceImageDataUrls(item);
  if (imageDataUrls.length > 0) {
    onStatus?.(`Attaching ${imageDataUrls.length} visual frame(s) to ${provider.name} [${provider.model}]${directLiteralMode ? " (Direct Literal)" : ""}...`);
  }

  const result = await generateWithLlm(
    provider,
    systemPrompt,
    userPrompt,
    onStatus,
    { maxTokens: 4096, imageDataUrls: imageDataUrls.length > 0 ? imageDataUrls : undefined }
  );

  let parsed: Partial<ReferenceAnalysis> = {};
  try {
    parsed = extractJsonObject<Partial<ReferenceAnalysis>>(result.text);
  } catch {
    const fallbackText = result.text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
    const grabField = (key: string): string => {
      const marker = `"${key}"`;
      const idx = fallbackText.indexOf(marker);
      if (idx === -1) return "";
      const colon = fallbackText.indexOf(":", idx + marker.length);
      if (colon === -1) return "";
      const startQuote = fallbackText.indexOf('"', colon + 1);
      if (startQuote === -1) return "";
      let out = "";
      let esc = false;
      for (let i = startQuote + 1; i < fallbackText.length; i++) {
        const ch = fallbackText[i];
        if (esc) {
          if (ch === "n") out += "\n";
          else if (ch === "t") out += "\t";
          else if (ch === "r") out += "";
          else out += ch;
          esc = false;
          continue;
        }
        if (ch === "\\") {
          esc = true;
          continue;
        }
        if (ch === '"') break;
        out += ch;
      }
      return out.trim();
    };
    parsed = {
      summary: grabField("summary") || fallbackText.slice(0, 420) || `Analyzed ${item.group} reference.`,
      detailedReport: grabField("detailedReport") || fallbackText,
      englishPromptTokens: grabField("englishPromptTokens") || item.userNotes || item.name,
      moodTone: grabField("moodTone") || "Cinematic",
      visualStyle: grabField("visualStyle"),
      lightingSpec: grabField("lightingSpec"),
      subjectDetails: grabField("subjectDetails"),
      audioCharacteristics: grabField("audioCharacteristics"),
      pacingNotes: grabField("pacingNotes"),
      scriptNotes: grabField("scriptNotes"),
    };
  }
  const rawDraft = parsed.characterLookDraft;
  const characterLookDraft = rawDraft && typeof rawDraft === "object"
    ? {
        label: String(rawDraft.label || `${item.name.replace(/\.[^.]+$/, "").slice(0, 24)} Look`).trim(),
        wardrobe: String(rawDraft.wardrobe || parsed.subjectDetails || "").trim(),
        positiveNotes: String(rawDraft.positiveNotes || "").trim(),
        negativeNotes: String(rawDraft.negativeNotes || "").trim(),
        poseAction: String(rawDraft.poseAction || "").trim(),
        voiceStyle: String(rawDraft.voiceStyle || parsed.audioCharacteristics || "").trim(),
        linkedProps: String(rawDraft.linkedProps || "").trim(),
      }
    : undefined;

  return {
    summary: parsed.summary || `Analyzed ${item.group} reference for ${item.role}.`,
    detailedReport: parsed.detailedReport || parsed.summary || "",
    englishPromptTokens: parsed.englishPromptTokens || item.userNotes || item.name,
    keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map(String).filter(Boolean).slice(0, 30) : [],
    motionStrings: Array.isArray(parsed.motionStrings) ? parsed.motionStrings.map(String).filter(Boolean).slice(0, 16) : [],
    moodTone: parsed.moodTone || "Cinematic",
    visualStyle: parsed.visualStyle || "",
    lightingSpec: parsed.lightingSpec || "",
    colorPalette: Array.isArray(parsed.colorPalette) ? parsed.colorPalette.slice(0, 8) : [],
    cameraMoves: Array.isArray(parsed.cameraMoves) ? parsed.cameraMoves.slice(0, 10) : [],
    subjectDetails: parsed.subjectDetails || "",
    audioCharacteristics: parsed.audioCharacteristics || "",
    pacingNotes: parsed.pacingNotes || "",
    scriptNotes: parsed.scriptNotes || "",
    continuityRules: Array.isArray(parsed.continuityRules) ? parsed.continuityRules.slice(0, 10) : [],
    characterLookDraft,
    environmentDraft: parsed.environmentDraft && typeof parsed.environmentDraft === "object"
      ? {
          name: String(parsed.environmentDraft.name || "").trim(),
          timeOfDay: String(parsed.environmentDraft.timeOfDay || "").trim(),
          weatherMood: String(parsed.environmentDraft.weatherMood || parsed.moodTone || "").trim(),
          lightingDetails: String(parsed.environmentDraft.lightingDetails || parsed.lightingSpec || "").trim(),
        }
      : undefined,
    propDraft: parsed.propDraft && typeof parsed.propDraft === "object"
      ? {
          name: String(parsed.propDraft.name || "").trim(),
          materialColor: String(parsed.propDraft.materialColor || "").trim(),
          conditionEra: String(parsed.propDraft.conditionEra || "").trim(),
          usedBy: String(parsed.propDraft.usedBy || "").trim(),
        }
      : undefined,
    studioBriefs: parsed.studioBriefs && typeof parsed.studioBriefs === "object"
      ? {
          imageGen: {
            prompt: String(parsed.studioBriefs.imageGen?.prompt || parsed.englishPromptTokens || "").trim(),
            negativePrompt: String(parsed.studioBriefs.imageGen?.negativePrompt || "blurry, watermark, distorted hands, extra limbs, low resolution").trim(),
            stylePreset: String(parsed.studioBriefs.imageGen?.stylePreset || parsed.visualStyle || "").trim(),
            lighting: String(parsed.studioBriefs.imageGen?.lighting || parsed.lightingSpec || "").trim(),
            camera: String(parsed.studioBriefs.imageGen?.camera || (Array.isArray(parsed.cameraMoves) ? parsed.cameraMoves[0] : "") || "").trim(),
          },
          audioGen: {
            voiceProfile: String(parsed.studioBriefs.audioGen?.voiceProfile || parsed.audioCharacteristics || "").trim(),
            bgmMood: String(parsed.studioBriefs.audioGen?.bgmMood || parsed.moodTone || "").trim(),
            sfxAmbience: String(parsed.studioBriefs.audioGen?.sfxAmbience || "").trim(),
            tempoPace: String(parsed.studioBriefs.audioGen?.tempoPace || parsed.pacingNotes || "").trim(),
          },
          videoGen: {
            motionPrompt: String(parsed.studioBriefs.videoGen?.motionPrompt || (Array.isArray(parsed.motionStrings) ? parsed.motionStrings.join("; ") : "") || "").trim(),
            cameraDirection: String(parsed.studioBriefs.videoGen?.cameraDirection || (Array.isArray(parsed.cameraMoves) ? parsed.cameraMoves.join(", ") : "") || "").trim(),
            shotPacing: String(parsed.studioBriefs.videoGen?.shotPacing || parsed.pacingNotes || "").trim(),
            transitionStyle: String(parsed.studioBriefs.videoGen?.transitionStyle || "").trim(),
          },
        }
      : undefined,
    tags: Array.isArray(parsed.tags) ? parsed.tags.slice(0, 12) : [item.group, item.role],
    analyzedAt: new Date().toISOString(),
    modelUsed: result.modelUsed || provider.model,
  };
}

/**
 * Synthesizes an overall AI Film Concept & Production Resource Checklist from all references.
 */
export async function generateConceptFromReferences(
  items: ReferenceItem[],
  providers: ApiProviderConfig[],
  language: "en" | "bn",
  onStatus?: (msg: string) => void,
  preferredProviderId?: string,
  preferredModelId?: string
): Promise<FilmConceptFromRefs> {
  const active = items.filter((i) => i.enabled);
  if (active.length === 0) {
    throw new Error("Add and enable at least one reference before generating a concept.");
  }
  const provider = findBestLlmProvider(providers, preferredProviderId, preferredModelId);
  if (!provider) {
    throw new Error("No active LLM provider found in API Hub.");
  }

  onStatus?.(`Synthesizing AI Film Concept from ${active.length} references...`);

  const digest = active
    .map((item, idx) => {
      const a = item.analysis;
      return `${idx + 1}. [${item.group.toUpperCase()} | ${item.role} | weight ${Math.round(
        item.weight * 100
      )}%] ${item.name}
   Notes: ${item.userNotes || "-"}
   Summary: ${a?.summary || "(not analyzed yet)"}
   English Tokens: ${a?.englishPromptTokens || "-"}
   Mood: ${a?.moodTone || "-"} | Lighting: ${a?.lightingSpec || "-"} | Audio: ${
        a?.audioCharacteristics || "-"
      }`;
    })
    .join("\n\n");

  const systemPrompt = `You are an executive AI Film Showrunner & Producer.
Given the project's Reference Library, synthesize a cohesive, production-ready AI Film Concept & Resource Checklist.
Return ONLY valid JSON with no markdown fences.
Write narrative titles/logline/checklist in ${language === "bn" ? "Bengali (natural, clear)" : "English"}, while keeping visualStyleGuide, visualNotes, and lightingAndMood in pure English for downstream AI image/video generation.`;

  const userPrompt = `PROJECT REFERENCES (${active.length} items):\n\n${digest}\n\nReturn strictly this JSON schema:
{
  "title": "Film title",
  "logline": "2-3 sentence gripping logline",
  "visualStyleGuide": "pure English master visual/cinematography style guide",
  "moodAndTone": "concise mood & emotional tone",
  "colorPalette": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "characters": [{ "name": "...", "role": "...", "visualNotes": "English visual cues" }],
  "environments": [{ "name": "...", "lightingAndMood": "English lighting/mood cues" }],
  "props": [{ "name": "...", "details": "English prop cues" }],
  "resourceChecklist": ["actionable resource item 1 to create/prepare", "..."],
  "audioDirection": "voiceover, BGM & SFX plan",
  "pacingAndCameraPlan": "shot duration, cut rhythm & camera movement plan"
}`;

  const result = await generateWithLlm(
    provider,
    systemPrompt,
    userPrompt,
    onStatus,
    { maxTokens: 4096 }
  );

  let parsed: Partial<FilmConceptFromRefs> = {};
  try {
    parsed = extractJsonObject<Partial<FilmConceptFromRefs>>(result.text);
  } catch {
    const cleaned = result.text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
    parsed = {
      title: grabJsonStringField(cleaned, "title") || "Untitled Reference-Driven Film",
      logline: grabJsonStringField(cleaned, "logline") || cleaned.slice(0, 420),
      visualStyleGuide: grabJsonStringField(cleaned, "visualStyleGuide"),
      moodAndTone: grabJsonStringField(cleaned, "moodAndTone") || "Cinematic",
      colorPalette: grabJsonStringArray(cleaned, "colorPalette"),
      resourceChecklist: grabJsonStringArray(cleaned, "resourceChecklist"),
      audioDirection: grabJsonStringField(cleaned, "audioDirection"),
      pacingAndCameraPlan: grabJsonStringField(cleaned, "pacingAndCameraPlan"),
    };
  }

  return {
    title: parsed.title || "Untitled Reference-Driven Film",
    logline: parsed.logline || "",
    visualStyleGuide: parsed.visualStyleGuide || "",
    moodAndTone: parsed.moodAndTone || "",
    colorPalette: Array.isArray(parsed.colorPalette) ? parsed.colorPalette : [],
    characters: Array.isArray(parsed.characters) ? parsed.characters : [],
    environments: Array.isArray(parsed.environments) ? parsed.environments : [],
    props: Array.isArray(parsed.props) ? parsed.props : [],
    resourceChecklist: Array.isArray(parsed.resourceChecklist) ? parsed.resourceChecklist : [],
    audioDirection: parsed.audioDirection || "",
    pacingAndCameraPlan: parsed.pacingAndCameraPlan || "",
    generatedAt: new Date().toISOString(),
  };
}
