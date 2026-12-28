import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  AlertCircle,
  MessageSquare,
  Download,
  RefreshCw,
  Cpu,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Code2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  ApiProviderConfig,
  AudienceProfile,
  Currency,
  Language,
  ShotDivision,
  StoryScene,
} from "../types/studio";
import { t } from "../utils/i18n";
import { buildDetailedStoryboardMarkdown } from "../utils/storyboard";
import { renderMarkdownToHtml } from "../utils/markdownPreview";
import { isTauriRuntime, writeTextFile } from "../utils/tauri";
import { fetchAvailableModels, generateWithLlm, loadAndActivateModel, LlmModelOption } from "../utils/llm";
import { formatRateLabel } from "../utils/currency";
import { sortProvidersFreeFirst } from "../utils/storage";

interface StoryStudioViewProps {
  scenes: StoryScene[];
  onChangeScenes: (scenes: StoryScene[]) => void;
  audience: AudienceProfile;
  providers: ApiProviderConfig[];
  language: Language;
  currency: Currency;
  onLogSpend?: (providerId: string, description: string, units: number) => void;
  onUpdateProviderModel?: (providerId: string, model: string) => void;
  activeProjectPath?: string | null;
  shotDivisions?: ShotDivision[];
}

export const StoryStudioView: React.FC<StoryStudioViewProps> = ({
  scenes,
  onChangeScenes,
  audience,
  providers,
  language,
  currency,
  onLogSpend,
  onUpdateProviderModel,
  activeProjectPath,
  shotDivisions = [],
}) => {
  const [showStoryboardMd, setShowStoryboardMd] = useState(true);
  const [mdViewMode, setMdViewMode] = useState<"html" | "code">("html");
  const [defaultDialogueLang, setDefaultDialogueLang] = useState<"en" | "bn" | "hi" | "multi">(
    (audience.storyLanguage as "en" | "bn" | "hi" | "multi") || "en"
  );
  const [selectedShotNumber, setSelectedShotNumber] = useState<number>(
    shotDivisions[0]?.shotNumber || 0
  );
  const activeShot = shotDivisions.find((s) => s.shotNumber === selectedShotNumber);

  const SAMPLE_CREATIVE_PROMPTS = [
    {
      label: language === "bn" ? "রহস্যময় শুরু + ডায়লগ" : "Atmospheric Opening + Dialogue",
      text: "Open on a quiet atmospheric wide shot with subtle tension. Introduce the lead character speaking a gripping opening hook line that raises a central mystery.",
    },
    {
      label: language === "bn" ? "ইমোশনাল মুখোমুখি" : "Emotional Confrontation",
      text: "Two characters confront each other in tight over-the-shoulder shots. Emotional, honest back-and-forth dialogue reveals hidden feelings and raises the stakes.",
    },
    {
      label: language === "bn" ? "ক্লু / টুইস্ট রিভিল" : "Mystery Clue Reveal",
      text: "Slow push-in close-up revealing an unexpected clue or object. Build suspense with quiet pacing and a dramatic realization line.",
    },
    {
      label: language === "bn" ? "অ্যাকশন / ক্লাইম্যাক্স" : "High-Tension Climax Beat",
      text: "Fast dynamic camera framing during the turning point. Crisp, urgent dialogue pushing the story directly into its emotional climax.",
    },
    {
      label: language === "bn" ? "সাইলেন্ট ভিজুয়াল বিট" : "Silent Visual Beat",
      text: "Pure visual storytelling shot with ambient sound, expressive character movement, and minimal or whispered voiceover narration.",
    },
  ];

  const makeDialogueForLang = (speaker: string, act: string, lang: "en" | "bn" | "hi" | "multi") => {
    if (lang === "bn") {
      return [
        { id: `dl-${Date.now()}-1`, speaker, emotion: "Intriguing", language: "bn" as const, text: `${act}: এই মুহূর্তটাই আমাদের পুরো গল্প বদলে দেবে...` },
        { id: `dl-${Date.now()}-2`, speaker: "Supporting", emotion: "Concerned", language: "bn" as const, text: "সত্যিই কি তুমি এই পথে এগিয়ে যেতে চাও?" },
      ];
    }
    if (lang === "hi") {
      return [
        { id: `dl-${Date.now()}-1`, speaker, emotion: "Intriguing", language: "hi" as const, text: `${act}: यही वह पल है जो सब कुछ बदल देगा...` },
        { id: `dl-${Date.now()}-2`, speaker: "Supporting", emotion: "Concerned", language: "hi" as const, text: "क्या तुम वाक़ई सच का सामना करने को तैयार हो?" },
      ];
    }
    return [
      { id: `dl-${Date.now()}-1`, speaker, emotion: "Intriguing", language: lang, text: `${act}: Everything changes the moment we cross this line.` },
      { id: `dl-${Date.now()}-2`, speaker: "Supporting", emotion: "Concerned", language: lang, text: "Are you sure you're ready for what comes next?" },
    ];
  };

  const handleCreateSceneForShot = (shot?: ShotDivision) => {
    const nextNum = scenes.length + 1;
    const leadSpeaker = (audience.charactersSummary || "Lead").split(/[,(]/)[0].trim() || "Lead";
    const sPrompt = promptInput.trim() || shot?.beat || `Cinematic scene for ${audience.productName || "AI Film"}`;
    const newScene: StoryScene = {
      id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sceneNumber: nextNum,
      shotNumber: shot?.shotNumber,
      title: shot ? `Shot ${shot.shotNumber} — ${shot.act}` : `Shot ${nextNum}`,
      location: audience.environment || "Atmospheric cinematic setting",
      visualPrompt: `${sPrompt}${shot ? ` | Shot framing: ${shot.camera}` : ""}`,
      cameraMove: shot?.camera || "Slow Dolly Push-In",
      durationSec: shot?.durationSec || 6,
      dialogues: makeDialogueForLang(leadSpeaker, shot?.act || `Shot ${nextNum}`, defaultDialogueLang),
    };
    onChangeScenes([...scenes, newScene]);
  };

  const handleGenerateAllShotsToScenes = () => {
    if (shotDivisions.length === 0) return;
    const leadSpeaker = (audience.charactersSummary || "Lead").split(/[,(]/)[0].trim() || "Lead";
    const rawChars = (audience.charactersSummary || "")
      .split(/[,\n]+/)
      .map((s) => s.split("(")[0].trim())
      .filter(Boolean);
    const secondSpeaker = rawChars[1] || "Supporting";
    const shotTemplates = [
      { label: "Wide Establishing", move: "Wide Establishing Shot → Slow Push-In", framing: "establish the full environment, atmosphere, and spatial geography" },
      { label: "Slow Pan / Action", move: "Slow Pan → Tracking Follow", framing: "follow the main movement and visual storytelling beat naturally" },
      { label: "Medium Two-Shot", move: "Medium Over-the-Shoulder → Two-Shot", framing: "frame character interaction, tension, and body language" },
      { label: "Character Close-Up", move: "Tight Character Close-Up → Shallow DOF", framing: "capture nuanced facial expression, eyes, and emotional shift" },
      { label: "Reaction / Detail Insert", move: "Detail Insert → Subtle Reaction Pull-Back", framing: "highlight a key prop, gesture, or emotional reaction beat" },
    ];
    const now = Date.now();
    const created: StoryScene[] = [];
    let globalShotIdx = 0;

    shotDivisions.forEach((sh) => {
      const plannedCount = Math.max(2, Math.min(5, Math.round((sh.durationSec || 15) / 5)));
      const sceneDur = Math.max(plannedCount * 2, sh.durationSec || plannedCount * 5);
      const baseDur = Math.floor(sceneDur / plannedCount);
      const remainder = sceneDur - baseDur * plannedCount;

      for (let i = 0; i < plannedCount; i++) {
        globalShotIdx += 1;
        const tpl = shotTemplates[i % shotTemplates.length];
        const dur = baseDur + (i === plannedCount - 1 ? remainder : 0);
        const speaker = i % 2 === 0 ? leadSpeaker : secondSpeaker;
        const dialogueLines =
          i === 0
            ? makeDialogueForLang(leadSpeaker, sh.act, defaultDialogueLang)
            : [
                {
                  id: `dlg-${now}-${sh.shotNumber}-${i}-0`,
                  speaker,
                  emotion: i === plannedCount - 1 ? "Reflective" : "Expressive",
                  language: defaultDialogueLang,
                  text:
                    defaultDialogueLang === "bn"
                      ? `${sh.act} — ${tpl.label}: ${sh.beat}`
                      : defaultDialogueLang === "hi"
                      ? `${sh.act} — ${tpl.label}: ${sh.beat}`
                      : `${sh.act} — ${tpl.label}: ${sh.beat}`,
                },
              ];

        created.push({
          id: `sc-${now}-${sh.shotNumber}-${i + 1}-${globalShotIdx}`,
          sceneNumber: globalShotIdx,
          shotNumber: sh.shotNumber,
          title: `Scene ${sh.shotNumber} · Shot ${i + 1}: ${tpl.label} — ${sh.act}`,
          location: audience.environment || "Atmospheric cinematic setting",
          visualPrompt: `Scene ${sh.shotNumber} (${sh.act}), Shot ${i + 1}/${plannedCount} [${tpl.label}]. Beat: ${sh.beat}. Camera: ${tpl.move} — ${tpl.framing}. Scene note: ${sh.camera}. Maintain consistent character faces, wardrobe, lighting, and color grade from Character Sheet.`,
          cameraMove: tpl.move,
          durationSec: dur,
          dialogues: dialogueLines,
        });
      }
    });

    onChangeScenes(created);
  };
  const [mdStatus, setMdStatus] = useState<string | null>(null);
  const storyboardMd = buildDetailedStoryboardMarkdown(scenes, audience);
  const handleDownloadMd = () => {
    const blob = new Blob([storyboardMd], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "storyboard.md";
    a.click();
    URL.revokeObjectURL(url);
    setMdStatus("Downloaded storyboard.md");
  };
  const handleSaveMdToDisk = async () => {
    if (!isTauriRuntime() || !activeProjectPath) {
      handleDownloadMd();
      return;
    }
    try {
      const target = `${activeProjectPath.replace(/\/+$/, "")}/02_story_storyboard/storyboard.md`;
      await writeTextFile(target, storyboardMd);
      setMdStatus(`Saved to ${target}`);
    } catch (e) {
      setMdStatus(e instanceof Error ? e.message : String(e));
    }
  };
  const dict = t(language);
  const llmProviders = sortProvidersFreeFirst(providers.filter((p) => p.category === "llm" && p.enabled));
  const [selectedProviderId, setSelectedProviderId] = useState<string>(
    llmProviders.find((p) => p.tier === "free_local" && p.enabled)?.id || llmProviders.find((p) => p.tier === "free_local")?.id || llmProviders.find((p) => p.enabled)?.id || llmProviders[0]?.id || "lm_studio"
  );
  const [promptInput, setPromptInput] = useState<string>(
    `[SCENE BREAKDOWN COMMAND] Film: "${audience.productName || "Untitled AI Film"}" (${audience.durationSec || 60}s total · ${audience.filmGenre || audience.tone || "cinematic"}). Divide each Scene into 3–4 camera shots (Wide Establishing → Medium Action → Close-Up Reaction) summing exactly to that Scene's duration. Include active Characters (${(audience.characterCards?.map((c) => c.name).filter(Boolean).join(", ")) || audience.charactersSummary || "Lead & Supporting"}), Sets (${(audience.environmentCards?.map((e) => e.name).filter(Boolean).join(", ")) || audience.environment || "Main location"}), and Hero Props (${(audience.propCards?.map((p) => p.name).filter(Boolean).join(", ")) || "Story props"}). Return a clean Shot Table with visual prompts (English), dialogues, and SFX.`
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<Record<string, LlmModelOption[]>>({});
  const [modelBusy, setModelBusy] = useState(false);
  const [processStatus, setProcessStatus] = useState<{
    phase: "idle" | "working" | "ready" | "error";
    message: string;
  } | null>(null);

  const activeProvider =
    llmProviders.find((p) => p.id === selectedProviderId) || llmProviders[0];

  const parseLlmOutputToScenes = (
    rawText: string,
    shotCtx: ShotDivision | undefined,
    startNum: number
  ): StoryScene[] => {
    const stamp = Date.now();
    const fallbackLocation = audience.environment || "Cinematic Set";
    const fallbackCamera = shotCtx?.camera || "Slow Dolly In";
    const fallbackDur = shotCtx?.durationSec ? Math.max(4, Math.min(15, shotCtx.durationSec)) : 6;

    // 1. Try JSON extraction first
    const cleaned = rawText
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();

    const jsonCandidates: string[] = [];
    if (cleaned.startsWith("[") || cleaned.startsWith("{")) {
      jsonCandidates.push(cleaned);
    }
    const arrMatch = cleaned.match(/\[[\s\S]*\]/);
    if (arrMatch) jsonCandidates.push(arrMatch[0]);
    const objMatch = cleaned.match(/\{[\s\S]*\}/);
    if (objMatch) jsonCandidates.push(objMatch[0]);

    for (const candidate of jsonCandidates) {
      try {
        const parsed = JSON.parse(candidate) as unknown;
        const arr = Array.isArray(parsed)
          ? parsed
          : parsed && typeof parsed === "object" && Array.isArray((parsed as Record<string, unknown>).scenes)
          ? ((parsed as Record<string, unknown>).scenes as unknown[])
          : null;
        if (arr && arr.length > 0) {
          const out: StoryScene[] = arr
            .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
            .map((sc, idx) => {
              const rawDlgs = Array.isArray(sc.dialogues) ? sc.dialogues : [];
              const dialogues = rawDlgs
                .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
                .map((d, dIdx) => ({
                  id: `dl-${stamp}-${idx}-${dIdx}`,
                  speaker: String(d.speaker || "Narrator").trim(),
                  emotion: String(d.emotion || "Natural").trim(),
                  language: defaultDialogueLang,
                  text: String(d.text || d.line || "").trim(),
                }))
                .filter((d) => d.text.length > 0);

              return {
                id: `sc-${stamp}-${idx}`,
                sceneNumber: startNum + idx,
                shotNumber: shotCtx?.shotNumber,
                title: String(sc.title || `Shot ${startNum + idx}`).trim(),
                location: String(sc.location || fallbackLocation).trim(),
                cameraMove: String(sc.cameraMove || sc.camera || fallbackCamera).trim(),
                visualPrompt: String(sc.visualPrompt || sc.visual || sc.description || "").trim() || "Cinematic composition, dramatic lighting.",
                durationSec: Math.max(3, Math.min(30, Number(sc.durationSec || sc.duration || fallbackDur) || fallbackDur)),
                dialogues:
                  dialogues.length > 0
                    ? dialogues
                    : [
                        {
                          id: `dl-${stamp}-${idx}-0`,
                          speaker: "Narrator",
                          emotion: "Cinematic",
                          language: defaultDialogueLang,
                          text: String(sc.dialogue || shotCtx?.beat || "").trim() || "...",
                        },
                      ],
              };
            });
          if (out.length > 0) return out;
        }
      } catch {
        // Fall through to markdown parser
      }
    }

    // 2. Fallback: Markdown / Free-form script parser (handles ### SCENE X:, **VISUAL PROMPT:**, **CAMERA MOVE:**, **DIALOGUE:**)
    const blocks = rawText
      .split(/(?=^\s*(?:#{1,4}\s*)?(?:\*\*)?(?:SCENE|সিন|Scene)\s*\d+)/gim)
      .map((b) => b.trim())
      .filter((b) => b.length > 15);

    const sourceBlocks = blocks.length > 0 ? blocks : [rawText.trim()];

    return sourceBlocks.map((block, idx) => {
      const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const firstLine = lines[0] || "";
      let title = `Shot ${startNum + idx}`;
      const titleMatch = firstLine.match(/(?:SCENE|সিন|Scene)\s*\d+[:\-–—\s]*(.*)/i);
      if (titleMatch && titleMatch[1]) {
        title = titleMatch[1].replace(/\*\*|#+/g, "").trim() || `Shot ${startNum + idx}`;
      } else if (shotCtx) {
        title = `Shot ${startNum + idx}: ${shotCtx.act}`;
      }

      const visMatch = block.match(/\*{0,2}VISUAL\s*PROMPT\*{0,2}\s*:?\s*([^\n]+(?:\n(?!\*{0,2}(?:CAMERA|DIALOGUE|LOCATION|SOUND|---))[^\n]+)*)/i);
      const camMatch = block.match(/\*{0,2}CAMERA\s*(?:MOVE)?\*{0,2}\s*:?\s*([^\n]+)/i);
      const locMatch = block.match(/\*{0,2}LOCATION\*{0,2}\s*:?\s*([^\n]+)/i);

      const dialogues: StoryScene["dialogues"] = [];
      let inDialogue = false;
      for (const ln of lines) {
        const cleanLn = ln.replace(/^\*\*|\*\*$/g, "").trim();
        if (/^DIALOGUE\s*:?$/i.test(cleanLn)) {
          inDialogue = true;
          continue;
        }
        if (/^(VISUAL PROMPT|CAMERA MOVE|LOCATION|---|###)/i.test(cleanLn)) {
          if (inDialogue && /^---$/.test(cleanLn)) inDialogue = false;
          continue;
        }
        // Parse lines like **MIRA (V.O., whispered):** এই ট্রামগুলো শুধু অতীত বহন করে।
        const dlgMatch = ln.match(/^\*{0,2}([A-Za-zঀ-৿\s.]+?)(?:\s*\(([^)]+)\))?\s*:\s*\*{0,2}\s*(.+)$/);
        if (dlgMatch && (inDialogue || !/^(VISUAL|CAMERA|LOCATION|SOUND|SFX|NOTE)/i.test(dlgMatch[1]))) {
          const spk = dlgMatch[1].replace(/\*/g, "").trim();
          const emo = (dlgMatch[2] || "Natural").replace(/\*/g, "").trim();
          const txt = dlgMatch[3].replace(/^\*\*|"|"+$/g, "").trim();
          if (spk && txt && !/^SOUND$/i.test(spk)) {
            dialogues.push({
              id: `dl-${stamp}-${idx}-${dialogues.length}`,
              speaker: spk,
              emotion: emo,
              language: defaultDialogueLang,
              text: txt,
            });
          }
        }
      }

      const visualPrompt = visMatch
        ? visMatch[1].replace(/\*\*/g, "").trim()
        : lines.slice(1, 4).join(" ").replace(/\*\*/g, "").slice(0, 320) || "Cinematic wide shot.";

      return {
        id: `sc-${stamp}-${idx}`,
        sceneNumber: startNum + idx,
        shotNumber: shotCtx?.shotNumber,
        title: title.slice(0, 80),
        location: locMatch ? locMatch[1].replace(/\*\*/g, "").trim() : fallbackLocation,
        cameraMove: camMatch ? camMatch[1].replace(/\*\*/g, "").trim() : fallbackCamera,
        visualPrompt,
        durationSec: fallbackDur,
        dialogues:
          dialogues.length > 0
            ? dialogues
            : [
                {
                  id: `dl-${stamp}-${idx}-0`,
                  speaker: "Narrator",
                  emotion: "Natural",
                  language: defaultDialogueLang,
                  text: shotCtx?.beat || "Story beat unfolds...",
                },
              ],
      };
    });
  };

  const handleGenerate = async () => {
    if (!activeProvider) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const langLabel =
        defaultDialogueLang === "bn"
          ? "Bengali (বাংলা)"
          : defaultDialogueLang === "hi"
          ? "Hindi (हिन्दी)"
          : "English";
      const shotContextLine = activeShot
        ? `Target Scene: Scene ${activeShot.shotNumber} (${activeShot.act}, ${activeShot.timecode}, ${activeShot.durationSec}s, Planned Camera Mix: ${activeShot.camera}, Story Beat: ${activeShot.beat}). Break this Scene into ${Math.max(2, activeShot.suggestedScenes || 3)} distinct camera SHOTS (e.g. Wide Establishing, Pan to Characters, Close-Up Face, Reaction Shot, Detail Insert).`
        : "Break the storyline into 3 to 5 distinct sequential camera SHOTS (Wide Establishing, Camera Pan, Character Close-Up, Reaction Shot) with natural dialogue.";

      const systemPrompt = [
        "You are a film director, cinematographer, and screenwriter.",
        "Return ONLY a valid JSON array of SHOT objects belonging to the target SCENE. No markdown fences, no commentary, no intro text.",
        `Write all dialogue text in ${langLabel}.`,
        'Schema: [{"title": "Shot title (e.g. Wide Rain Establishing / Close-Up Reaction)", "location": "Consistent scene setting", "cameraMove": "Wide Establishing / Slow Pan / Close-Up / Over-the-Shoulder", "visualPrompt": "Detailed English visual prompt for AI keyframe & video generation", "durationSec": 4, "dialogues": [{"speaker": "Character Name", "emotion": "Natural/Tense/Whispered", "text": "Spoken dialogue line"}]}]',
        shotContextLine,
      ].join(" ");

      setProcessStatus({
        phase: "working",
        message:
          language === "bn"
            ? `${activeProvider.name} [${activeProvider.model}] দিয়ে সরাসরি সিন ও ডায়লগ তৈরি হচ্ছে...`
            : `Generating structured scenes & dialogue on ${activeProvider.name} [${activeProvider.model}]...`,
      });
      const result = await generateWithLlm(
        activeProvider,
        systemPrompt,
        promptInput,
        (msg) => setProcessStatus({ phase: "working", message: msg })
      );

      const createdScenes = parseLlmOutputToScenes(
        result.text,
        activeShot,
        scenes.length + 1
      );
      onChangeScenes([...scenes, ...createdScenes]);
  
      setProcessStatus({
        phase: "ready",
        message:
          language === "bn"
            ? `সম্পন্ন! ${createdScenes.length}টি নতুন শট (টাইটেল ও ডায়লগসহ) সরাসরি নিচের Shots & Dialogue Editor-এ যুক্ত হয়েছে (${result.providerUsed} · ~${result.estimatedTokens} tokens)`
            : `Done! Auto-created ${createdScenes.length} shot(s) with title & dialogue in Shots & Dialogue Editor via ${result.providerUsed} [${result.modelUsed}] (~${result.estimatedTokens} tokens)`,
      });

      if (onLogSpend && activeProvider.costPerUnitUsd > 0) {
        const units = Math.max(0.2, Number((result.estimatedTokens / 1000).toFixed(2)));
        onLogSpend(
          activeProvider.id,
          `Story scene generation (${result.modelUsed})`,
          units
        );
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to connect to selected LLM endpoint.";
      setErrorMsg(msg);
      setProcessStatus({ phase: "error", message: msg });
    } finally {
      setLoading(false);
    }
  };

  const addScene = () => {
    const nextNum = scenes.length + 1;
    const newScene: StoryScene = {
      id: `sc-${Date.now()}`,
      sceneNumber: nextNum,
      title: `Shot ${nextNum}`,
      location: "Modern Studio Interior",
      visualPrompt: "Cinematic medium shot, warm rim lighting, shallow depth of field",
      cameraMove: "Slow Dolly In",
      durationSec: 6,
      dialogues: [
        {
          id: `dl-${Date.now()}`,
          speaker: "Narrator",
          emotion: "Confident",
          text: audience.ctaText || "Your story begins right here.",
        },
      ],
    };
    onChangeScenes([...scenes, newScene]);
  };

  const removeScene = (id: string) => {
    onChangeScenes(
      scenes
        .filter((s) => s.id !== id)
        .map((s, idx) => ({ ...s, sceneNumber: idx + 1 }))
    );
  };

  const updateScene = (id: string, patch: Partial<StoryScene>) => {
    onChangeScenes(scenes.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addDialogue = (sceneId: string) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      dialogues: [
        ...scene.dialogues,
        {
          id: `dl-${Date.now()}`,
          speaker: "Character",
          emotion: "Natural",
          language: defaultDialogueLang,
          text:
            defaultDialogueLang === "bn"
              ? "এখানে বাংলা সংলাপ লিখুন..."
              : defaultDialogueLang === "hi"
              ? "यहाँ हिंदी संवाद लिखें..."
              : "Write spoken line here...",
        },
      ],
    });
  };

  const updateDialogue = (
    sceneId: string,
    dialogueId: string,
    field: "speaker" | "emotion" | "text" | "language",
    value: string
  ) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      dialogues: scene.dialogues.map((d) =>
        d.id === dialogueId ? { ...d, [field]: value } : d
      ),
    });
  };

  const removeDialogue = (sceneId: string, dialogueId: string) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      dialogues: scene.dialogues.filter((d) => d.id !== dialogueId),
    });
  };

  const exportMarkdownScript = () => {
    const lines = [
      `# ${audience.productName || "Untitled Film"} — Script`,
      `Brand: ${audience.brandName || "N/A"} | Audience: ${audience.targetAudience || "N/A"} | Tone: ${audience.tone}`,
      "",
      ...scenes.flatMap((s) => [
        `## Shot ${s.sceneNumber}: ${s.title} (${s.durationSec}s)`,
        `- **Location:** ${s.location}`,
        `- **Camera:** ${s.cameraMove}`,
        `- **Visual Prompt:** ${s.visualPrompt}`,
        "",
        ...s.dialogues.map(
          (d) => `**${d.speaker}** (${d.emotion}): ${d.text}`
        ),
        "",
      ]),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "story-script.md";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-100 sm:text-2xl">
            {dict.storyTitle}
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-slate-400">
            {dict.storySubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportMarkdownScript}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50 hover:text-teal-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export .md
          </button>
          <button
            type="button"
            onClick={addScene}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Shot
          </button>
        </div>
      </div>

      {/* LLM Connector Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              AI Script Generator (Local & Optional Paid LLMs)
            </h3>
          </div>
          {activeProvider && (
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                activeProvider.tier === "free_local"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {activeProvider.tier === "free_local"
                ? dict.freeLocalBadge
                : dict.optionalPaidBadge}{" "}
              · {formatRateLabel(activeProvider.costPerUnitUsd, activeProvider.unitLabel, currency)}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-300">
              Select LLM Engine
            </label>
            <select
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {llmProviders.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.tier === "free_local" ? "FREE" : "PAID"})
                </option>
              ))}
            </select>
            {activeProvider && (() => {
              const modelList = availableModels[activeProvider.id] || [];
              const runFetch = async () => {
                setModelBusy(true);
                setErrorMsg(null);
                setProcessStatus({ phase: "working", message: `Connecting to ${activeProvider.name}...` });
                try {
                  const list = await fetchAvailableModels(activeProvider, (m) =>
                    setProcessStatus({ phase: "working", message: m })
                  );
                  setAvailableModels((prev) => ({ ...prev, [activeProvider.id]: list }));
                  setProcessStatus({
                    phase: "ready",
                    message: `Found ${list.length} available model(s) on ${activeProvider.name}. Select one to load.`,
                  });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setErrorMsg(msg);
                  setProcessStatus({ phase: "error", message: msg });
                } finally {
                  setModelBusy(false);
                }
              };
              const runLoad = async (targetModel: string) => {
                setModelBusy(true);
                setErrorMsg(null);
                try {
                  const msg = await loadAndActivateModel(activeProvider, targetModel, (m) =>
                    setProcessStatus({ phase: "working", message: m })
                  );
                  onUpdateProviderModel?.(activeProvider.id, targetModel);
                  setProcessStatus({ phase: "ready", message: msg });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setErrorMsg(msg);
                  setProcessStatus({ phase: "error", message: msg });
                } finally {
                  setModelBusy(false);
                }
              };
              return (
                <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400">
                  <p className="truncate font-mono text-[11px] text-teal-300">
                    {activeProvider.endpoint}
                  </p>
                  <p className="text-[11px]">
                    Active Model: <span className="font-mono text-slate-200">{activeProvider.model}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={runFetch}
                      disabled={modelBusy}
                      className="inline-flex items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/10 px-2 py-1 text-[10.5px] font-semibold text-teal-300 hover:bg-teal-500/20 disabled:opacity-50"
                    >
                      {modelBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                      {language === "bn" ? "মডেল খুঁজুন" : "Fetch Models"}
                    </button>
                    <button
                      type="button"
                      onClick={() => runLoad(activeProvider.model)}
                      disabled={modelBusy || !activeProvider.model.trim()}
                      className="inline-flex items-center gap-1 rounded-md bg-teal-500 px-2 py-1 text-[10.5px] font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
                    >
                      <Cpu className="h-3 w-3" />
                      {language === "bn" ? "লোড করুন" : "Load Model"}
                    </button>
                  </div>
                  {modelList.length > 0 && (
                    <select
                      value={activeProvider.model}
                      onChange={(e) => runLoad(e.target.value)}
                      className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
                    >
                      {!modelList.some((m) => m.id === activeProvider.model) && activeProvider.model && (
                        <option value={activeProvider.model}>{activeProvider.model}</option>
                      )}
                      {modelList.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}{m.details ? ` — ${m.details}` : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="space-y-3 lg:col-span-8">
            {shotDivisions.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-teal-500/30 bg-slate-950/70 px-2.5 py-1.5">
                <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wider text-teal-300">
                  {language === "bn" ? "সিন:" : "Scene:"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const idx = shotDivisions.findIndex((x) => x.shotNumber === selectedShotNumber);
                    const prev = shotDivisions[idx > 0 ? idx - 1 : shotDivisions.length - 1];
                    setSelectedShotNumber(prev.shotNumber);
                    setPromptInput(
                      `Shot ${prev.shotNumber} (${prev.timecode}, ${prev.durationSec}s) — ${prev.act}. Camera: ${prev.camera}. Beat: ${prev.beat}`
                    );
                  }}
                  title="Previous Shot"
                  className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <select
                  value={selectedShotNumber || shotDivisions[0].shotNumber}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setSelectedShotNumber(num);
                    const sh = shotDivisions.find((x) => x.shotNumber === num);
                    if (sh) {
                      setPromptInput(
                        `Scene ${sh.shotNumber} (${sh.timecode}, ${sh.durationSec}s) — ${sh.act}. Camera: ${sh.camera}. Beat: ${sh.beat}`
                      );
                    }
                  }}
                  className="min-w-[200px] flex-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-100"
                >
                  {shotDivisions.map((sh) => {
                    const count = scenes.filter((sc) => sc.shotNumber === sh.shotNumber).length;
                    return (
                      <option key={sh.shotNumber} value={sh.shotNumber}>
                        SCENE {sh.shotNumber} · {sh.timecode} · {sh.act} ({count} {count === 1 ? "shot" : "shots"} · plan ~{sh.suggestedScenes || 3} shots)
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const idx = shotDivisions.findIndex((x) => x.shotNumber === selectedShotNumber);
                    const next = shotDivisions[idx >= 0 && idx < shotDivisions.length - 1 ? idx + 1 : 0];
                    setSelectedShotNumber(next.shotNumber);
                    setPromptInput(
                      `Shot ${next.shotNumber} (${next.timecode}, ${next.durationSec}s) — ${next.act}. Camera: ${next.camera}. Beat: ${next.beat}`
                    );
                  }}
                  title="Next Scene"
                  className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleGenerateAllShotsToScenes}
                  title={language === "bn" ? "সব সিন ও শট/ফ্রেম অটোমেটিক তৈরি করুন" : "Auto-generate all Scenes, Shots & Frames"}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                >
                  <Sparkles className="h-3 w-3" />
                  {language === "bn" ? `সব (${shotDivisions.length})` : `All (${shotDivisions.length})`}
                </button>
              </div>
            )}

            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-semibold text-slate-400">
                {language === "bn" ? "স্যাম্পল প্রম্পট:" : "Sample Prompts:"}
              </span>
              {SAMPLE_CREATIVE_PROMPTS.map((sp, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPromptInput(sp.text)}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] font-semibold text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  {sp.label}
                </button>
              ))}
            </div>

            <label className="block text-xs font-medium text-slate-300">
              Creative Prompt
            </label>
            <textarea
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-teal-400 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {loading ? (language === "bn" ? "শট তৈরি হচ্ছে..." : "Generating Shots...") : (language === "bn" ? "প্রম্পট থেকে শট + ডায়লগ জেনারেট" : "Generate Shots + Dialogue")}
              </button>
              <button
                type="button"
                onClick={() => handleCreateSceneForShot(activeShot)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                {activeShot
                  ? language === "bn"
                    ? `Scene ${activeShot.shotNumber}-এর শট + ডায়লগ তৈরি`
                    : `Create Shot + Dialogue (Scene ${activeShot.shotNumber})`
                  : language === "bn"
                  ? "প্রম্পট থেকে শট + ডায়লগ তৈরি"
                  : "Create Shot + Dialogue from Prompt"}
              </button>
              <span className="text-[11px] text-slate-500">
                Supports LM Studio (localhost:1234/v1) & Ollama (localhost:11434/v1)
              </span>
            </div>
          </div>
        </div>

        {processStatus && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3 py-2 font-mono text-[11.5px] ${
              processStatus.phase === "error"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                : processStatus.phase === "ready"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-teal-500/30 bg-teal-500/10 text-teal-200"
            }`}
          >
            {processStatus.phase === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : processStatus.phase === "ready" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            )}
            <span>{processStatus.message}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}


      </div>

      {/* Split-Screen: Scenes & Dialogue (LEFT) | Sticky Master Storyboard Live Preview (RIGHT) */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* LEFT: Editable Scenes & Multi-Language Dialogue */}
        <div className="space-y-4 xl:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-4 py-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-300">
              {language === "bn"
                ? "শট ও ডায়লগ এডিটর (বাঁ দিকে)"
                : "Shots & Dialogue Editor"}
            </span>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">
                {language === "bn" ? "ডায়লগ ভাষা:" : "Dialogue Lang:"}
              </span>
              {(
                [
                  { id: "bn", label: "বাংলা" },
                  { id: "hi", label: "हिन्दी" },
                  { id: "en", label: "English" },
                  { id: "multi", label: "Multi" },
                ] as { id: "en" | "bn" | "hi" | "multi"; label: string }[]
              ).map((lg) => (
                <button
                  key={lg.id}
                  type="button"
                  onClick={() => setDefaultDialogueLang(lg.id)}
                  className={`rounded-md border px-2 py-0.5 font-semibold transition ${
                    defaultDialogueLang === lg.id
                      ? "border-amber-400/70 bg-amber-500/20 text-amber-200"
                      : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {lg.label}
                </button>
              ))}
            </div>
          </div>

          {/* Add Shot */}
      <div className="space-y-4">
        {scenes.map((scene) => (
          <div
            key={scene.id}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500/15 font-mono text-xs font-bold text-teal-300">
                  {scene.sceneNumber}
                </span>
                {scene.shotNumber && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                    SCENE {scene.shotNumber}
                  </span>
                )}
                <input
                  type="text"
                  value={scene.title}
                  onChange={(e) =>
                    updateScene(scene.id, { title: e.target.value })
                  }
                  className="rounded-lg border border-transparent bg-transparent px-2 py-1 text-base font-semibold text-slate-100 hover:border-slate-700 focus:border-teal-500 focus:bg-slate-950 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Duration (s):</span>
                <input
                  type="number"
                  min={2}
                  max={120}
                  value={scene.durationSec}
                  onChange={(e) =>
                    updateScene(scene.id, {
                      durationSec: Math.max(2, Number(e.target.value) || 5),
                    })
                  }
                  className="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeScene(scene.id)}
                  className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                  title="Delete scene"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Location
                </label>
                <input
                  type="text"
                  value={scene.location}
                  onChange={(e) =>
                    updateScene(scene.id, { location: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Camera Move
                </label>
                <input
                  type="text"
                  value={scene.cameraMove}
                  onChange={(e) =>
                    updateScene(scene.id, { cameraMove: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">
                  Visual Prompt
                </label>
                <input
                  type="text"
                  value={scene.visualPrompt}
                  onChange={(e) =>
                    updateScene(scene.id, { visualPrompt: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Dialogues */}
            <div className="mt-4 space-y-2 border-t border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                  <MessageSquare className="h-3.5 w-3.5 text-teal-400" />
                  Dialogue Flow
                </span>
                <button
                  type="button"
                  onClick={() => addDialogue(scene.id)}
                  className="text-xs font-semibold text-teal-300 hover:text-teal-200"
                >
                  + Add Line
                </button>
              </div>
              {scene.dialogues.map((line) => (
                <div
                  key={line.id}
                  className="grid gap-2 rounded-xl border border-slate-800/80 bg-slate-950/80 p-2.5 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    value={line.speaker}
                    onChange={(e) =>
                      updateDialogue(scene.id, line.id, "speaker", e.target.value)
                    }
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-teal-200 sm:col-span-2"
                    placeholder="Speaker"
                  />
                  <input
                    type="text"
                    value={line.emotion}
                    onChange={(e) =>
                      updateDialogue(scene.id, line.id, "emotion", e.target.value)
                    }
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 sm:col-span-2"
                    placeholder="Tone"
                  />
                  <select
                    value={line.language || defaultDialogueLang}
                    onChange={(e) =>
                      updateDialogue(scene.id, line.id, "language", e.target.value)
                    }
                    title="Dialogue Language"
                    className="rounded-lg border border-slate-800 bg-slate-900 px-1.5 py-1.5 text-[11px] font-semibold text-amber-300 sm:col-span-2"
                  >
                    <option value="bn">বাংলা</option>
                    <option value="hi">हिन्दी</option>
                    <option value="en">EN</option>
                    <option value="multi">Multi</option>
                  </select>
                  <input
                    type="text"
                    value={line.text}
                    onChange={(e) =>
                      updateDialogue(scene.id, line.id, "text", e.target.value)
                    }
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 sm:col-span-5"
                    placeholder={
                      (line.language || defaultDialogueLang) === "bn"
                        ? "বাংলা সংলাপ লিখুন..."
                        : (line.language || defaultDialogueLang) === "hi"
                        ? "हिंदी संवाद लिखें..."
                        : "Dialogue line..."
                    }
                  />
                  <button
                    type="button"
                    onClick={() => removeDialogue(scene.id, line.id)}
                    className="flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 sm:col-span-1"
                    title="Remove line"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
        </div>

        {/* RIGHT: Sticky Live Master Storyboard Preview (HTML / Raw MD Code) */}
        <div className="xl:col-span-6 xl:sticky xl:top-3 xl:self-start">
          {/* Scenes & Dialogue Flow */}
      {/* Master Storyboard Markdown Blueprint Toggle & Live Preview (v1.0.31) */}
      <div className="rounded-2xl border border-teal-500/30 bg-slate-900/75 p-3">
        <div className="flex flex-nowrap items-center justify-between gap-2 overflow-x-auto pb-1">
          <div className="flex shrink-0 items-center gap-1.5">
            <h3 className="text-xs font-bold tracking-wide text-teal-300 sm:text-sm">
              {language === "bn" ? "মাস্টার স্টোরিবোর্ড" : "Master Storyboard"}
            </h3>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
              {scenes.length}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5">
              <button
                type="button"
                onClick={() => {
                  setShowStoryboardMd(true);
                  setMdViewMode("html");
                }}
                title="Live HTML Preview"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-bold transition ${
                  showStoryboardMd && mdViewMode === "html"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Eye className="h-3 w-3" />
                HTML
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowStoryboardMd(true);
                  setMdViewMode("code");
                }}
                title="Raw Markdown Code (.md)"
                className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10.5px] font-bold transition ${
                  showStoryboardMd && mdViewMode === "code"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Code2 className="h-3 w-3" />
                MD
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(storyboardMd).catch(() => {});
                setMdStatus(language === "bn" ? "কপি হয়েছে!" : "Copied!");
              }}
              title="Copy storyboard.md"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/60"
            >
              <Copy className="h-3 w-3" />
              <span className="hidden sm:inline">{language === "bn" ? "কপি" : "Copy"}</span>
            </button>
            <button
              type="button"
              onClick={() => { void handleSaveMdToDisk(); }}
              title={activeProjectPath && isTauriRuntime() ? "Save storyboard.md to Disk" : "Download storyboard.md"}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-[10.5px] font-bold text-white hover:bg-emerald-500"
            >
              <Download className="h-3 w-3" />
              <span className="hidden sm:inline">{activeProjectPath && isTauriRuntime() ? "Save" : ".md"}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowStoryboardMd((v) => !v)}
              title={showStoryboardMd ? "Hide Preview" : "Show Preview"}
              className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:border-teal-500/60"
            >
              {showStoryboardMd ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
        {mdStatus && (
          <p className="mt-1 font-mono text-[10.5px] text-emerald-300">{mdStatus}</p>
        )}
        {showStoryboardMd && (
          <div className="mt-2">
            {mdViewMode === "html" ? (
              <div
                className="storyboard-html-preview max-h-[calc(100vh-160px)] overflow-auto rounded-xl border border-slate-800 bg-slate-950/95 p-4 text-[13px] leading-relaxed"
                dangerouslySetInnerHTML={{
                  __html: renderMarkdownToHtml(storyboardMd),
                }}
              />
            ) : (
              <pre className="max-h-[calc(100vh-160px)] overflow-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-200">
                {storyboardMd}
              </pre>
            )}
          </div>
        )}
      </div>
        </div>
      </div>
    </div>
  );
};
