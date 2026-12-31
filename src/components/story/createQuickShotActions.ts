import { StoryScene } from "../../types/studio";
import { confirmOverwrite } from "../../utils/contentGuard";
import { resolveEffectiveCharacter, expandAttachedKeywords, estimateShotDurationSec, sortScenesByParentGroup } from "../../utils/storyboard";
import { generateWithLlm } from "../../utils/llm";
import { buildWorldEnvironmentDirective } from "../../utils/promptGuidelines";

export function createQuickShotActions(ctx: any) {
  const {
    activeProvider,
    audience,
    defaultDialogueLang,
    formatShotLabel,
    language,
    onChangeScenes,
    reindexScenes,
    resolvedStoryLangName,
    scenes,
    setActiveSceneId,
    setAiShotBusyId,
    setErrorMsg,
    setProcessStatus,
    shotDivisions,
    syncDivisionsTiming,
    updateScene,
  } = ctx;

  const handleQuickAiShotAction = async (
    scene: StoryScene,
    action: "fill_all" | "polish_visual" | "suggest_title" | "suggest_location" | "suggest_camera" | "suggest_motion" | "suggest_look" | "suggest_duration" | "polish_dialogue" | "split_shot"
  ) => {
    if (!activeProvider) {
      setErrorMsg(
        language === "bn"
          ? "AI ব্যবহার করতে API Hub থেকে একটি LLM চালু করুন।"
          : "Enable an LLM in API Hub to use quick AI shot actions."
      );
      return;
    }
    const labelMap: Record<typeof action, { bn: string; en: string }> = {
      fill_all: { bn: `${formatShotLabel(scene)}-এর সব ফিল্ড (লোকেশন, ক্যামেরা, মোশন, লুক, প্রম্পট)`, en: `All production fields of ${formatShotLabel(scene)}` },
      suggest_title: { bn: `${formatShotLabel(scene)}-এর শট টাইটেল`, en: `Shot Title of ${formatShotLabel(scene)}` },
      suggest_location: { bn: `${formatShotLabel(scene)}-এর Location`, en: `Location of ${formatShotLabel(scene)}` },
      polish_visual: { bn: `${formatShotLabel(scene)}-এর Visual Prompt`, en: `Visual Prompt of ${formatShotLabel(scene)}` },
      suggest_camera: { bn: `${formatShotLabel(scene)}-এর Camera Move`, en: `Camera Move of ${formatShotLabel(scene)}` },
      suggest_motion: { bn: `${formatShotLabel(scene)}-এর Character Motion`, en: `Character Motion of ${formatShotLabel(scene)}` },
      suggest_look: { bn: `${formatShotLabel(scene)}-এর Look / Wardrobe Override`, en: `Look / Wardrobe Override of ${formatShotLabel(scene)}` },
      suggest_duration: { bn: `${formatShotLabel(scene)}-এর টাইম ডিউরেশন`, en: `Duration of ${formatShotLabel(scene)}` },
      polish_dialogue: { bn: `${formatShotLabel(scene)}-এর ডায়লগ`, en: `Dialogue of ${formatShotLabel(scene)}` },
      split_shot: { bn: `${formatShotLabel(scene)}-কে ২টি সাব-শটে ভাগ করা`, en: `Splitting ${formatShotLabel(scene)} into 2 sub-shots` },
    };
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: labelMap[action].bn,
      enLabel: labelMap[action].en,
      bnHint: "Cancel চাপলে আগের লেখা অপরিবর্তিত থাকবে।",
      enHint: "Click Cancel to keep your current shot text unchanged.",
    });
    if (!ok) return;

    setAiShotBusyId(scene.id);
    setErrorMsg(null);
    const dlgLang = resolvedStoryLangName;
    const parentDiv = scene.shotNumber
      ? shotDivisions.find((d: any) => d.shotNumber === scene.shotNumber)
      : undefined;
    const dialogueSummary = scene.dialogues
      .map((d) => `${d.speaker || "Character"}${d.lookLabel ? ` [${d.lookLabel}]` : ""} (${d.emotion || "Natural"}${d.action ? `, Motion: ${d.action}` : ""}): ${d.text || ""}`)
      .filter((line) => line.trim().length > 0)
      .join(" | ");
    const matchedChars = (audience.characterCards || [])
      .filter((c: any) => {
        const nm = (c.name || "").trim().toLowerCase();
        if (!nm) return false;
        return (
          scene.dialogues.some((d) => (d.speaker || "").toLowerCase().includes(nm)) ||
          (scene.title || "").toLowerCase().includes(nm)
        );
      })
      .map((c: any) => resolveEffectiveCharacter(c, parentDiv, scene).summary)
      .join(" ; ");

    // Neighbor-aware scene continuity: inspect Previous & Next shots + Production Bible Environment lock
    const orderedForCtx = sortScenesByParentGroup(scenes);
    const orderedIdx = orderedForCtx.findIndex((s) => s.id === scene.id);
    const prevShot = orderedIdx > 0 ? orderedForCtx[orderedIdx - 1] : undefined;
    const nextShot = orderedIdx >= 0 && orderedIdx < orderedForCtx.length - 1 ? orderedForCtx[orderedIdx + 1] : undefined;
    const sameScenePrev = prevShot && prevShot.shotNumber === scene.shotNumber;
    const sameSceneNext = nextShot && nextShot.shotNumber === scene.shotNumber;
    const locLower = (scene.location || "").toLowerCase();
    const matchedEnv = (audience.environmentCards || []).find((env: any) => {
      const en = (env.name || "").trim().toLowerCase();
      return en && (locLower.includes(en) || en.includes(locLower));
    });
    const envLockText = matchedEnv
      ? [matchedEnv.name, matchedEnv.timeOfDay, matchedEnv.weatherMood, matchedEnv.lightingDetails].filter(Boolean).join(" | ")
      : "";
    const propsLockText = (audience.propCards || [])
      .filter((p: any) => (p.name || "").trim())
      .map((p: any) => [p.name, p.materialColor, p.conditionEra, p.usedBy ? `used by ${p.usedBy}` : ""].filter(Boolean).join(" — "))
      .join(" ; ");
    const formatNeighbor = (nb: StoryScene, tag: string) =>
      `${tag} [${formatShotLabel(nb)}]: Title="${nb.title}" | Location="${nb.location}" | Camera="${nb.cameraMove}"${nb.characterMotion ? ` | Motion="${nb.characterMotion}"` : ""} | Visual="${(nb.visualPrompt || "").slice(0, 220)}"`;

    // Story-first context WITHOUT stale old visualPrompt so AI builds fresh visuals from real scene anchors
    const storyFirstCtx = [
      parentDiv ? `Parent Scene Title: SCENE ${parentDiv.shotNumber} — ${parentDiv.act}` : (scene.shotNumber ? `Parent Scene: SCENE ${scene.shotNumber}` : ""),
      parentDiv?.beat ? `Scene Story Beat: ${parentDiv.beat}` : "",
      (parentDiv?.sceneDetails || "").trim()
        ? `Scene Details (SHARED ANCHOR — APPLIES TO ALL SHOTS IN THIS SCENE): ${(parentDiv?.sceneDetails || "").trim()}`
        : "",
      `Current Shot: ${formatShotLabel(scene)} — ${scene.title}`,
      (scene.shotDetails || "").trim() ? `Short Shot Details (PRIMARY STORY ANCHOR): ${(scene.shotDetails || "").trim()}` : "",
      `Location / Setting: ${scene.location}`,
      envLockText ? `Scene Environment & Lighting Lock (Production Bible): ${envLockText}` : "",
      propsLockText ? `Hero Props Lock (Production Bible — keep accurate, do not invent wrong props): ${propsLockText}` : "",
      (() => {
        const kwAll = Array.from(new Set([...(parentDiv?.attachedKeywords || []), ...(scene.attachedKeywords || [])]));
        const expandedKw = expandAttachedKeywords(kwAll, audience);
        return expandedKw.length > 0
          ? `Attached Priority Keyword DETAILS (translate directly & literally into English with ZERO imagination; MUST include inside visual/image/background/video prompts): ${expandedKw.join(" || ")}`
          : "";
      })(),
      `Camera Move: ${scene.cameraMove}`,
      scene.characterMotion ? `Character Motion / Acting: ${scene.characterMotion}` : "",
      matchedChars ? `Character Sheet (LOCK EXACT FACE, AGE, BUILD & VISUAL SIGNATURE across all looks — ONLY change outfit/styling; weave BOTH Positive & Negative look traits/drawbacks directly into the story, acting & dialogue): ${matchedChars}` : "",
      dialogueSummary ? `Dialogue, Emotions & Character Actions: ${dialogueSummary}` : "",
      prevShot ? formatNeighbor(prevShot, sameScenePrev ? "Previous Shot (SAME SCENE — match continuity FROM this frame)" : "Previous Shot (preceding scene transition)") : "",
      nextShot ? formatNeighbor(nextShot, sameSceneNext ? "Next Shot (SAME SCENE — smoothly lead INTO this frame)" : "Next Shot (upcoming scene transition)") : "",
    ]
      .filter(Boolean)
      .join("\n");

    const ctx = `${storyFirstCtx}\nCurrent Visual Note: ${scene.visualPrompt}`;

    try {
      const worldDirective = buildWorldEnvironmentDirective(storyFirstCtx);
      const priorityRule = (fieldName: string, manualText?: string) => {
        const cleaned = (manualText || "").trim();
        return cleaned
          ? `PRIORITY RULE (MANUAL-FIRST): The user manually wrote this ${fieldName}: "${cleaned}". Treat it as PRIMARY AUTHORITY — preserve 100% of its meaning/intent (even if written in Bengali, Hindi, or rough English) and IMPROVISE/POLISH it into crisp cinematic ENGLISH. Do NOT replace it with an unrelated value.`
          : `PRIORITY RULE (CONTEXT FALLBACK): The ${fieldName} field is currently EMPTY. Inspect the Previous Shot, Next Shot, Parent Scene Title/Beat, Production Bible Environment & Character Locks, and Dialogue to infer and fill the most accurate, continuous value.`;
      };
      if (action === "fill_all") {
        const res = await generateWithLlm(
          activeProvider,
          [
            `You are a Hollywood film director, cinematographer, costume designer, and continuity supervisor.`,
            `RULE #1 (HIGHEST AUTHORITY — SHORT SHOT DETAILS): Every single concrete action, object, mood, character interaction, and setting written in "Short Shot Details" MUST be faithfully depicted in location, cameraMove, characterMotion, lookOverride, and visualPrompt. OVERRIDE any conflicting stale text. Never invent unrelated events or change what the user wrote in Short Shot Details.`,
            `STRICT TIMELINE & BEFORE-vs-AFTER LOCK: Preserve exact chronological direction (before vs. after, departing vs. returning). NEVER flip "eating dinner BEFORE leaving for night-shift office" into "returning home from daytime work to eat dinner". Zero cliché assumptions contradicting Scene Details or Short Shot Details.`,
            `STRICT MULTILINGUAL → ENGLISH DIRECT LITERAL RULE (NO IMAGINATION): For ALL Props, Attached Keywords, Shot Keywords, Environment/Background details, Scene Details, Short Shot Details, Character Looks, Positive/Negative traits, Shot Title, and Motion/Actions written in Bengali, Hindi, or ANY non-English language, TRANSLATE THEM DIRECTLY & LITERALLY AS-IS into 100% pure ENGLISH. ZERO imagination, ZERO invented extra objects/colors/props/backgrounds, ZERO creative embellishment or alteration — utilize ONLY the exact translated English words directly inside location, cameraMove, characterMotion, lookOverride, and visualPrompt. Never leave untranslated non-English text in visual/technical fields, and NEVER drop any user-provided detail. CHARACTER LOOK TRAIT RULE: Both Look Advantages (positiveNotes) AND Look Disadvantages / Negative Traits (negativeNotes) are essential storytelling facts — preserve them faithfully in story writing, acting, dialogue, and visuals (do NOT omit them or confuse them with graphical/render negative prompts).`,
            `STRICT SHOT-SCOPE RULE for lookOverride: Describe wardrobe/look ONLY for characters actually present in THIS shot (format: "Name: ... | Name2: ..."). Zero meta-notes like "same as previous shot".`,
            `Return ONLY valid JSON: {"location":"...","cameraMove":"...","characterMotion":"...","lookOverride":"...","visualPrompt":"...","durationSec":6}. No markdown fences, no commentary.`,
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        const cleaned = res.text.replace(/```json|```/g, "").trim();
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (!match) throw new Error("LLM did not return valid JSON for Fill All.");
        const parsed = JSON.parse(match[0]);
        const patch: Partial<StoryScene> = {};
        if (typeof parsed.location === "string" && parsed.location.trim()) patch.location = parsed.location.trim();
        if (typeof parsed.cameraMove === "string" && parsed.cameraMove.trim()) patch.cameraMove = parsed.cameraMove.trim();
        if (typeof parsed.characterMotion === "string" && parsed.characterMotion.trim()) patch.characterMotion = parsed.characterMotion.trim();
        if (typeof parsed.lookOverride === "string" && parsed.lookOverride.trim()) patch.lookOverride = parsed.lookOverride.trim();
        if (typeof parsed.visualPrompt === "string" && parsed.visualPrompt.trim()) patch.visualPrompt = parsed.visualPrompt.trim();
        if (Number(parsed.durationSec) >= 2 && Number(parsed.durationSec) <= 60) {
          patch.durationSec = Math.round(Number(parsed.durationSec) * 2) / 2;
        }
        updateScene(scene.id, patch);
        setProcessStatus({
          phase: "ready",
          message: `Filled Location, Camera, Motion, Look & Visual Prompt for ${formatShotLabel(scene)} from Title, Details & Dialogue.`,
        });
      } else if (action === "suggest_title") {
        const res = await generateWithLlm(
          activeProvider,
          [
            `You are a film director and script supervisor. Create a crisp, accurate, cinematic shot title (3-8 words) STRICTLY in ${dlgLang} using its native script that reflects the exact subject, emotion, and action beat of this shot based on Parent Scene Title, Location, Camera Move, Character Motion, Dialogue & Emotions, and Previous/Next Shots. Translate/adapt the title cleanly into ${dlgLang}. Return ONLY the title text. No quotes, no prefix like 'Shot 1:' or 'শট ১:', no extra commentary.`,
            scene.title?.trim()
              ? `PRIORITY RULE (MANUAL-FIRST): Preserve 100% of the user's Shot Title intent ("${scene.title.trim()}") and polish/translate it cleanly into ${dlgLang}.`
              : `PRIORITY RULE (CONTEXT FALLBACK): Shot Title is empty — infer the best cinematic title in ${dlgLang} from the shot context.`,
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        const cleanTitle = res.text
          .trim()
          .replace(/^["']|["']$/g, "")
          .replace(/^(?:Scene\s+\d+\s*[·\-:]\s*)?(?:Shot\s+\d+\s*[:\-–—]\s*)?/i, "")
          .trim()
          .slice(0, 80);
        if (cleanTitle) updateScene(scene.id, { title: cleanTitle });
        setProcessStatus({ phase: "ready", message: `Updated Shot Title for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_location") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a film director, location manager, and continuity supervisor. Output the concise, concrete ENGLISH location / set name (3-10 words) for THIS shot.",
            priorityRule("Location", scene.location),
            "STRICT CONTINUITY: If empty and this shot is inside the same scene as the Previous Shot or Next Shot, keep the exact same location unless the shot title or dialogue clearly moves to a new place. Return ONLY the clean ENGLISH location phrase (no quotes, no prefix like 'Location:', no extra commentary).",
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        const cleanLoc = res.text
          .trim()
          .replace(/^["'`]+|["'`]+$/g, "")
          .replace(/^(?:Location\s*(?:\/\s*Setting)?\s*[:\-–—]\s*)/i, "")
          .trim()
          .slice(0, 120);
        if (cleanLoc) updateScene(scene.id, { location: cleanLoc });
        setProcessStatus({ phase: "ready", message: `Updated Location for ${formatShotLabel(scene)}.` });
      } else if (action === "polish_visual") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a faithful image-prompt translator and continuity supervisor. Build the image/background prompt strictly and literally from the provided Scene Details, Shot Details, Location, Environment/Background, Character Sheet, Look/Persona, Props, Attached Keywords, Camera Move, Character Motion/Acting, and Dialogue. DIRECT LITERAL TRANSLATION LOCK (NO IMAGINATION): Translate every prop, keyword, environment/background detail, look trait, and shot action from Bengali, Hindi, or ANY non-English language DIRECTLY AS-IS into 100% pure ENGLISH. DO NOT invent, imagine, substitute, embellish, or add extra objects/colors/events that the user did not specify — use the exact translated English words directly. NEVER leave non-English scripts inside Image/Background/Video prompts. STRICT CONTINUITY RULE: Keep character faces, age, hair, wardrobe, props, room/background layout, time of day, lighting direction, and color grade consistent with the Previous Shot (unless explicitly changed). Output ONLY 1 clean, literal English prompt paragraph (no quotes, no markdown, no intro).",
            (scene.shotDetails || "").trim()
              ? `RULE #1 (HIGHEST AUTHORITY — SHORT SHOT DETAILS): The user specified this exact shot plan: "${(scene.shotDetails || "").trim()}". Translate its full meaning into 100% pure ENGLISH and build the ENTIRE Visual Prompt faithfully around every detail written here. OVERRIDE any stale or mismatched old Visual Prompt text.`
              : priorityRule("Visual Prompt", scene.visualPrompt),
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        updateScene(scene.id, { visualPrompt: res.text.trim().replace(/^["']|["']$/g, "") });
        setProcessStatus({ phase: "ready", message: `Built Visual Prompt from Scene Title, Location & Dialogue for Shot ${scene.sceneNumber}.` });
      } else if (action === "suggest_camera") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a Hollywood film director and continuity supervisor. Choose the single best camera movement strictly based on the Parent Scene Title, Shot Title, Location, Dialogue & Emotions, and Previous/Next Shots (vary framing smoothly without jarring axis flips or jumping from extreme close-up to unrelated wide unless motivated). If the scene describes a building, office exterior, city, street, crowd, or large-scale action, strongly prefer exterior/wide/aerial/crane/tracking moves (e.g. 'Aerial Drone Flyover', 'Building Facade Tilt-Up', 'City Skyline Reveal', 'Crane Sweep Descent', 'Car Chase Low-Angle Track', 'Exterior-to-Interior Push-In', 'Street-Level Tracking Wide'). Return ONLY a short camera movement name (3-6 words). No extra text.",
            priorityRule("Camera Move", scene.cameraMove),
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        updateScene(scene.id, { cameraMove: res.text.trim().replace(/^["']|["']$/g, "").slice(0, 60) });
        setProcessStatus({ phase: "ready", message: `Updated Camera Move for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_motion") {
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a film director, acting coach, and continuity supervisor. Describe the single clearest physical character motion, posture, blocking, and acting state for this shot strictly based on the Parent Scene Title, Shot Title, Location, Camera Move, Character Sheet, Dialogue & Emotions, and Previous/Next Shots. STRICT CONTINUITY: Continue naturally from the Previous Shot's posture/position and smoothly lead toward the Next Shot (no sudden teleporting or unexplained pose resets). Return ONLY one concise ENGLISH acting/motion phrase (6-18 words). No quotes, no extra commentary.",
            priorityRule("Character Motion", scene.characterMotion),
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          storyFirstCtx
        );
        updateScene(scene.id, {
          characterMotion: res.text.trim().replace(/^["']|["']$/g, "").slice(0, 140),
        });
        setProcessStatus({ phase: "ready", message: `Updated Character Motion for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_look") {
        // Strictly scope AI Look / Wardrobe generation to THIS shot's own content, environment, situation & cast
        const shotCastDetails: string[] = [];
        const shotTextLow = [
          scene.title || "",
          scene.location || "",
          scene.characterMotion || "",
          scene.visualPrompt || "",
          ...scene.dialogues.map((d) => `${d.speaker || ""} ${d.text || ""}`),
        ]
          .join(" ")
          .toLowerCase();
        for (const c of (audience.characterCards || [])) {
          const nm = (c.name || "").trim();
          if (!nm) continue;
          if (!shotTextLow.includes(nm.toLowerCase())) continue;
          const profileParts = [c.ageBuild, c.wardrobe, c.visualSignature].filter(Boolean).join(", ");
          shotCastDetails.push(profileParts ? `${nm}: ${profileParts}` : nm);
        }
        const shotOnlyLookCtx = [
          `Shot Title: ${scene.title}`,
          `Location / Environment: ${scene.location}`,
          envLockText ? `Environment & Lighting: ${envLockText}` : "",
          scene.cameraMove ? `Camera Move: ${scene.cameraMove}` : "",
          scene.characterMotion ? `Character Motion / Situation: ${scene.characterMotion}` : "",
          scene.visualPrompt ? `Shot Visual Description: ${scene.visualPrompt}` : "",
          dialogueSummary ? `Dialogue & Emotions: ${dialogueSummary}` : "",
          shotCastDetails.length > 0 ? `Characters in THIS Shot (Production Bible baseline):\n${shotCastDetails.join("\n")}` : "",
          scene.lookOverride ? `User Manual Look Override for THIS Shot: ${scene.lookOverride}` : "",
        ]
          .filter(Boolean)
          .join("\n");
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a Hollywood costume designer, hair/makeup artist, and character visualizer. Describe the exact Look & Wardrobe strictly for THIS SINGLE SHOT based ONLY on this shot's own content, environment, mood, lighting, action, and dialogue.",
            priorityRule("Look / Wardrobe Override", scene.lookOverride),
            "STRICT SHOT-ONLY RULES:",
            "1) Describe ONLY the characters who actually appear in THIS shot, matching this exact shot's location, atmosphere, situation, and lighting.",
            "2) Be concrete and visual: exact clothing/outfit (or physical state), fabric/colors, jewelry/accessories, hair, makeup, and visible mood/physical details fitting THIS moment.",
            "3) Do NOT mention other shots, transitions, or meta-commentary (NEVER write 'same as previous shot', 'implied/in transition', or 'Note:').",
            "4) NEVER mix one character's look onto another. Always format each character separately as: 'Name: <shot-specific look & wardrobe>' separated by ' | ' (e.g., 'Piyali: ... | Ashok: ...').",
            "5) Return ONLY that single crisp ENGLISH line (no quotes, no bullets, no markdown, no extra text).",
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          shotOnlyLookCtx
        );
        const cleanLook = res.text
          .trim()
          .replace(/^["'`]+|["'`]+$/g, "")
          .replace(/^(?:Look\s*(?:\/\s*Wardrobe)?\s*(?:Override)?\s*[:\-–—]\s*)/i, "")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 420);
        if (cleanLook) {
          updateScene(scene.id, { lookOverride: cleanLook });
        }
        setProcessStatus({ phase: "ready", message: `Generated shot-specific Look / Wardrobe for ${formatShotLabel(scene)}.` });
      } else if (action === "suggest_duration") {
        const baselineEst = estimateShotDurationSec(scene);
        const res = await generateWithLlm(
          activeProvider,
          [
            "You are a film editor and pacing supervisor. Calculate the ideal screen duration (in seconds, between 2 and 60, rounded to 0.5 increments) for THIS single shot based on its dialogue length & speaking language (Bengali/Hindi ~1.85 words/sec, English ~2.35 words/sec), emotional pauses, acting/motion beats, camera movement speed, and visual establishing needs.",
            `Reference baseline estimate: ${baselineEst} seconds.`,
            "Return ONLY a single number (for example: 4.5 or 7). No units, no explanation, no extra text.",
          ].join("\n"),
          storyFirstCtx
        );
        const matchNum = res.text.match(/\d+(?:\.\d+)?/);
        const parsedSec = matchNum ? parseFloat(matchNum[0]) : baselineEst;
        const clamped = Math.max(2, Math.min(60, Math.round(parsedSec * 2) / 2));
        const nextScenes = scenes.map((s: any) => (s.id === scene.id ? { ...s, durationSec: clamped } : s));
        onChangeScenes(nextScenes);
        syncDivisionsTiming(nextScenes);
        setProcessStatus({
          phase: "ready",
          message: `AI set ${formatShotLabel(scene)} duration: ${scene.durationSec}s → ${clamped}s (Scene total synced).`,
        });
      } else if (action === "polish_dialogue") {
        const res = await generateWithLlm(
          activeProvider,
          `You are a screenwriter and acting director. Rewrite the dialogue lines naturally & emotionally STRICTLY in ${dlgLang}, and provide concise physical acting/motion for each line in "action" (English, e.g. "leans forward anxiously, gripping cup" or "turns away toward window"). Return ONLY a JSON array: [{"speaker":"...","emotion":"...","action":"...","text":"..."}]`,
          ctx
        );
        const match = res.text.match(/\[[\s\S]*\]/);
        if (match) {
          const parsed = JSON.parse(match[0]);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const stamp = Date.now();
            updateScene(scene.id, {
              dialogues: parsed.map((d: Record<string, unknown>, i: number) => ({
                id: `dl-${stamp}-${i}`,
                speaker: String(d.speaker || scene.dialogues[i]?.speaker || "Lead"),
                emotion: String(d.emotion || "Natural"),
                action: String(d.action || d.motion || d.acting || scene.dialogues[i]?.action || "").trim() || undefined,
                language: defaultDialogueLang,
                text: String(d.text || ""),
              })),
            });
          }
        }
        setProcessStatus({ phase: "ready", message: `Polished dialogue & acting cues for Shot ${scene.sceneNumber}.` });
      } else if (action === "split_shot") {
        const res = await generateWithLlm(
          activeProvider,
          [
            `You are a film director, cinematographer, and continuity supervisor. Split this shot into 2 sequential shorter camera sub-shots (e.g. Wide/Medium then Close-Up Reaction) with STRICT visual continuity (exact same wardrobe, hair, lighting, color grade, room layout, props, and progressive character motion from sub-shot 1 → sub-shot 2, aligned with Previous/Next Shots). Keep dialogue text STRICTLY in ${dlgLang}, and keep visualPrompt, cameraMove, characterMotion, and dialogue action in pure ENGLISH.`,
            `Include concrete Hollywood cameraMove, shot-level physical characterMotion (posture/blocking/acting), and per-line dialogue action (gesture/expression while speaking).`,
            `Return ONLY JSON array: [{"title":"...","cameraMove":"...","characterMotion":"...","visualPrompt":"...","durationSec":4,"dialogues":[{"speaker":"...","emotion":"...","action":"...","text":"..."}]}]`,
            worldDirective,
          ]
            .filter(Boolean)
            .join("\n\n"),
          ctx
        );
        const match = res.text.match(/\[[\s\S]*\]/);
        if (!match) throw new Error("LLM did not return valid sub-shot JSON.");
        const parsed = JSON.parse(match[0]);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const stamp = Date.now();
          const subShots: StoryScene[] = parsed.map((item: Record<string, unknown>, i: number) => ({
            id: `sc-${stamp}-sub-${i}`,
            sceneNumber: scene.sceneNumber + i,
            shotNumber: scene.shotNumber,
            title: String(item.title || `${scene.title} (${i + 1})`),
            location: scene.location,
            cameraMove: String(item.cameraMove || "Slow Dolly Push-In"),
            characterMotion: String(item.characterMotion || item.motion || item.acting || scene.characterMotion || "").trim() || undefined,
            visualPrompt: String(item.visualPrompt || scene.visualPrompt),
            durationSec: Math.max(2, Number(item.durationSec) || Math.max(3, Math.round(scene.durationSec / 2))),
            dialogues: Array.isArray(item.dialogues) && item.dialogues.length > 0
              ? item.dialogues.map((d: Record<string, unknown>, j: number) => ({
                  id: `dl-${stamp}-${i}-${j}`,
                  speaker: String(d.speaker || "Lead"),
                  emotion: String(d.emotion || "Natural"),
                  action: String(d.action || d.motion || d.acting || "").trim() || undefined,
                  language: defaultDialogueLang,
                  text: String(d.text || ""),
                }))
              : scene.dialogues.map((d, j) => ({ ...d, id: `dl-${stamp}-${i}-${j}` })),
          }));
          const pos = scenes.findIndex((x: any) => x.id === scene.id);
          if (pos >= 0) {
            const next = [...scenes];
            next.splice(pos, 1, ...subShots);
            onChangeScenes(reindexScenes(next));
            setActiveSceneId(subShots[0].id);
          }
        }
        setProcessStatus({ phase: "ready", message: `Split Shot ${scene.sceneNumber} into sub-shots.` });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setAiShotBusyId(null);
    }
  };

  return {
    handleQuickAiShotAction,
  };
}
