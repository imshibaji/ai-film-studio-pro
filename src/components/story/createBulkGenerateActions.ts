import { StoryScene } from "../../types/studio";
import { confirmOverwrite } from "../../utils/contentGuard";
import { extractCharacterLookClause, sortScenesByParentGroup } from "../../utils/storyboard";
import { generateWithLlm } from "../../utils/llm";
import { buildWorldEnvironmentDirective } from "../../utils/promptGuidelines";

export function createBulkGenerateActions(ctx: any) {
  const {
    activeProvider,
    activeShot,
    audience,
    defaultDialogueLang,
    formatShotLabel,
    language,
    makeDialogueForLang,
    onChangeScenes,
    onChangeShotDivisions,
    onLogSpend,
    parseLlmOutputToScenes,
    promptInput,
    scenes,
    setAiSceneLookBusyKey,
    setErrorMsg,
    setLoading,
    setProcessStatus,
    shotDivisions,
    updateSceneLookOverride,
  } = ctx;

  const handleGenerateAllShotsToScenes = async () => {
    if (shotDivisions.length === 0) return;
    if (scenes.length > 0) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `Story Studio-তে থাকা ${scenes.length}টি শট ও ডায়লগ`,
        enLabel: `${scenes.length} existing shot(s) & dialogue in Story Studio`,
        bnHint: "Cancel চাপলে আগের সব শট ও ডায়লগ অপরিবর্তিত থাকবে।",
        enHint: "Click Cancel to keep all existing shots & dialogue intact.",
      });
      if (!ok) return;
    }
    const leadSpeaker = (audience.charactersSummary || "Lead").split(/[,(]/)[0].trim() || "Lead";
    const rawChars = (audience.charactersSummary || "")
      .split(/[,\n]+/)
      .map((s: any) => s.split("(")[0].trim())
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

    shotDivisions.forEach((sh: any) => {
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

      const orderedExisting = sortScenesByParentGroup(scenes);
      const lastExistingShot = activeShot
        ? [...orderedExisting].reverse().find((s) => (s.shotNumber || 0) <= activeShot.shotNumber)
        : orderedExisting[orderedExisting.length - 1];
      const charBibleLock = (audience.characterCards || [])
        .map((c: any) => [c.name, c.ageBuild, c.wardrobe, c.visualSignature].filter(Boolean).join(", "))
        .filter(Boolean)
        .join(" | ");
      const envBibleLock = (audience.environmentCards || [])
        .map((e: any) => [e.name, e.timeOfDay, e.weatherMood, e.lightingDetails].filter(Boolean).join(", "))
        .filter(Boolean)
        .join(" | ");
      const continuityContract = [
        "SCENE-WIDE CONTINUITY CONTRACT (CRITICAL): All shots in this sequence MUST feel like one continuous movie scene with ZERO jarring jumps. Lock consistent (a) character face, age, hair & wardrobe, (b) exact room/exterior architecture & props, (c) time of day, weather, lighting direction & color grade, and (d) cinematic lens/film look across every shot's visualPrompt. Each shot's cameraMove and characterMotion MUST progress smoothly from the previous shot (matched screen direction, posture handoff, eyeline match, no teleporting).",
        charBibleLock ? `Character Appearance Lock: ${charBibleLock}` : "",
        envBibleLock ? `Environment & Lighting Lock: ${envBibleLock}` : "",
        lastExistingShot
          ? `Previous Shot Anchor (continue smoothly FROM): [${formatShotLabel(lastExistingShot)}] ${lastExistingShot.title} | Location: ${lastExistingShot.location} | Camera: ${lastExistingShot.cameraMove}${lastExistingShot.characterMotion ? ` | Motion: ${lastExistingShot.characterMotion}` : ""} | Visual: ${(lastExistingShot.visualPrompt || "").slice(0, 200)}`
          : "",
      ]
        .filter(Boolean)
        .join(" ");

      const worldDirective = buildWorldEnvironmentDirective(`${shotContextLine}\n${promptInput}`);
      const systemPrompt = [
        "You are a film director, cinematographer, continuity supervisor, and screenwriter.",
        "Return ONLY a valid JSON array of SHOT objects belonging to the target SCENE. No markdown fences, no commentary, no intro text.",
        `Write ONLY spoken dialogue "text" in ${langLabel} (dialogue language is separate for video/voiceover). For ALL other fields ("location", "cameraMove", "characterMotion", dialogue "action", and "visualPrompt"), translate EVERY non-English word from Production Bible Characters, Looks, Environments (e.g. flat, luxury flat, office), Props, Keywords, and Beat DIRECTLY & LITERALLY AS-IS into 100% pure ENGLISH — ZERO imagination, ZERO invented extra objects or changes, ZERO non-English script inside image/visual prompts.`,
        "Every shot MUST specify: (1) a concrete Hollywood cameraMove (e.g. Drone Aerial Reveal, Slow Dolly Push-In, Tracking Follow, Over-the-Shoulder (OTS), Whip Pan, Steadicam Walk-and-Talk, Rack Focus), (2) physical shot-level characterMotion (posture, movement, blocking, or acting state), and (3) per-line dialogue action (gesture, facial expression, or physical beat while speaking).",
        continuityContract,
        'Schema: [{"title": "Shot title (e.g. Wide Rain Establishing / Close-Up Reaction)", "location": "Consistent scene setting", "cameraMove": "Specific Hollywood camera move", "characterMotion": "Physical posture, movement, or acting beat for this shot", "visualPrompt": "Detailed English visual prompt for AI keyframe & video generation", "durationSec": 4, "dialogues": [{"speaker": "Character Name", "emotion": "Natural/Tense/Whispered", "action": "Physical acting/gesture while speaking this line", "text": "Spoken dialogue line"}]}]',
        shotContextLine,
        worldDirective,
      ]
        .filter(Boolean)
        .join(" ");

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
        result.text, activeShot, scenes.length + 1
      , audience, defaultDialogueLang);
      onChangeScenes(sortScenesByParentGroup([...scenes, ...createdScenes]));
  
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


  const handleGenerateSceneLook = async (sceneKey: number) => {
    if (!onChangeShotDivisions) return;
    if (!activeProvider) {
      setErrorMsg(
        language === "bn"
          ? "AI ব্যবহার করতে API Hub থেকে একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to generate a Scene Look with AI."
      );
      return;
    }
    const div = shotDivisions.find((d: any) => d.shotNumber === sceneKey);
    const existing = (div?.lookOverride || "").trim();
    if (existing) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `Scene ${sceneKey}-এর Scene Look Override`,
        enLabel: `Scene Look Override for Scene ${sceneKey}`,
        bnHint: "Cancel চাপলে আগের Scene Look অপরিবর্তিত থাকবে।",
        enHint: "Click Cancel to keep your current Scene Look unchanged.",
      });
      if (!ok) return;
    }
    setAiSceneLookBusyKey(sceneKey);
    setErrorMsg(null);
    try {
      const sceneShots = scenes.filter((s: any) => (s.shotNumber || 0) === sceneKey);
      const prevDiv = [...shotDivisions]
        .filter((d) => d.shotNumber < sceneKey && (d.lookOverride || "").trim())
        .sort((a, b) => b.shotNumber - a.shotNumber)[0];
      const sceneTextLow = [
        div?.act || "",
        div?.beat || "",
        ...sceneShots.map((s: any) => `${s.title} ${s.location} ${s.visualPrompt} ${s.dialogues.map((d: any) => `${d.speaker} ${d.text}`).join(" ")}`),
      ]
        .join(" ")
        .toLowerCase();

      const charPriorLooks: string[] = [];
      const orderedAll = sortScenesByParentGroup(scenes);
      const firstSceneShotIdx = orderedAll.findIndex((s) => (s.shotNumber || 0) === sceneKey);
      const scanLimit = firstSceneShotIdx >= 0 ? firstSceneShotIdx : orderedAll.length;

      for (const c of (audience.characterCards || [])) {
        const nm = (c.name || "").trim();
        if (!nm) continue;
        if (sceneShots.length > 0 && !sceneTextLow.includes(nm.toLowerCase())) continue;
        let lastLook = "";
        let lastFrom = "";
        for (let i = scanLimit - 1; i >= 0; i--) {
          const nb = orderedAll[i];
          const cl = extractCharacterLookClause(nb.lookOverride || "", nm);
          if (cl) {
            lastLook = cl;
            lastFrom = formatShotLabel(nb);
            break;
          }
        }
        if (!lastLook && prevDiv) {
          const cl = extractCharacterLookClause(prevDiv.lookOverride || "", nm);
          if (cl) {
            lastLook = cl;
            lastFrom = `Scene ${prevDiv.shotNumber} Look`;
          }
        }
        if (!lastLook) {
          const bibleLook = [c.ageBuild, c.wardrobe, c.visualSignature].filter(Boolean).join(", ");
          if (bibleLook) {
            lastLook = bibleLook;
            lastFrom = "Production Bible";
          }
        }
        if (lastLook) {
          charPriorLooks.push(`${nm} [Last established in ${lastFrom}]: ${lastLook}`);
        }
      }

      const shotSummary = sceneShots
        .slice(0, 8)
        .map((s: any) => `- ${formatShotLabel(s)}: ${s.title} | Loc: ${s.location} | Motion: ${s.characterMotion || ""}`)
        .join("\n");

      // Explicitly grab the LAST SHOT of the immediately preceding scene as the starting continuity anchor
      const prevSceneShots = orderedAll.filter((s) => (s.shotNumber || 0) > 0 && (s.shotNumber || 0) < sceneKey);
      const prevSceneLastShot = prevSceneShots.length > 0 ? prevSceneShots[prevSceneShots.length - 1] : undefined;
      const prevSceneLastLook = (prevSceneLastShot?.lookOverride || "").trim() || (prevDiv?.lookOverride || "").trim();

      const ctx = [
        div ? `Target Scene: SCENE ${div.shotNumber} — ${div.act}` : `Target Scene: SCENE ${sceneKey}`,
        div?.beat ? `Scene Story Beat: ${div.beat}` : "",
        existing
          ? `USER-WRITTEN MANUAL SCENE LOOK (PRIMARY AUTHORITY — analyze, preserve EVERY detail, refine & polish into clean English 'Name: ... | Name2: ...'): ${existing}`
          : "",
        prevSceneLastLook
          ? `STARTING CONTINUITY FROM PREVIOUS SCENE'S LAST SHOT [${prevSceneLastShot ? formatShotLabel(prevSceneLastShot) : `Scene ${prevDiv?.shotNumber}`}]: ${prevSceneLastLook}`
          : "",
        charPriorLooks.length > 0 ? `CHARACTER-BY-CHARACTER LAST ESTABLISHED LOOKS:\n${charPriorLooks.join("\n")}` : "",
        shotSummary ? `Shots in this Scene:\n${shotSummary}` : "",
      ]
        .filter(Boolean)
        .join("\n\n");

      const worldDirective = buildWorldEnvironmentDirective(ctx);
      const sysRules = existing
        ? [
            "You are a strict Hollywood costume designer, character visualizer, and continuity supervisor.",
            "MODE: IMPROVE & POLISH USER'S MANUAL SCENE LOOK.",
            "1) Treat the USER-WRITTEN MANUAL SCENE LOOK as your PRIMARY SOURCE OF TRUTH. Analyze it carefully (even if written in Bengali, Hindi, or rough English notes) and preserve 100% of the user's intended outfit, colors, jewelry, physical state, and styling details.",
            "2) Translate/refine it into crisp, production-ready ENGLISH, filling in subtle continuity details from the Previous Scene's Last Shot ONLY where the user did not specify a change.",
            "3) NEVER discard or contradict what the user manually wrote, and NEVER overlap one character's look onto another.",
            "4) ALWAYS format every character separately as: 'Name: <polished look>' joined with ' | ' (e.g., 'Piyali: ... | Ashok: ...').",
            "5) Return ONLY that single concise ENGLISH line (no quotes, no bullets, no markdown, no extra text).",
          ]
        : [
            "You are a strict Hollywood costume designer, character visualizer, and continuity supervisor.",
            "MODE: CONTINUE FROM PREVIOUS SCENE'S LAST SHOT.",
            "1) Copy and carry forward the exact look/wardrobe of every character from the PREVIOUS SCENE'S LAST SHOT as the starting point for THIS Scene.",
            "2) Keep clothing, jewelry, hair, and physical appearance continuous — adjust ONLY what the current Scene Story Beat or shots clearly motivate.",
            "3) NEVER overlap or mix one character's look onto another. ALWAYS format every character separately as: 'Name: <continuous look>' joined with ' | ' (e.g., 'Piyali: ... | Ashok: ...').",
            "4) Return ONLY that single concise ENGLISH line (no quotes, no bullets, no markdown, no extra text).",
          ];
      const res = await generateWithLlm(
        activeProvider,
        [...sysRules, worldDirective].filter(Boolean).join("\n\n"),
        ctx
      );
      const cleanLook = res.text
        .trim()
        .replace(/^["'`]+|["'`]+$/g, "")
        .replace(/^(?:Scene\s*Look\s*(?:\/\s*Wardrobe)?\s*(?:Override)?\s*[:\-–—]\s*)/i, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 480);
      if (cleanLook) {
        updateSceneLookOverride(sceneKey, cleanLook);
        setProcessStatus({
          phase: "ready",
          message:
            language === "bn"
              ? `Scene ${sceneKey}-এর AI Scene Look আপডেট হয়েছে (আগের সিনের সাথে সামঞ্জস্য রেখে)।`
              : `Updated continuous AI Scene Look for Scene ${sceneKey}.`,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setAiSceneLookBusyKey(null);
    }
  };

  return {
    handleGenerateAllShotsToScenes,
    handleGenerate,
    handleGenerateSceneLook,
  };
}
