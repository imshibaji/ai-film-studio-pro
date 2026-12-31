import { DialogueLine, ShotDivision, StoryScene } from "../../types/studio";
import { extractJsonObject, extractSceneObjectsFromText } from "../../utils/llm";

export const parseLlmOutputToScenes = (
    rawText: string,
    shotCtx: ShotDivision | undefined,
    startNum: number,
    audience?: any,
    defaultDialogueLang: "en" | "bn" | "hi" | "multi" = "en"
  ): StoryScene[] => {
    const stamp = Date.now();
    const fallbackLocation = audience?.environment || "Cinematic Set";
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
                  action: String(d.action || d.motion || d.acting || "").trim() || undefined,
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
                characterMotion: String(sc.characterMotion || sc.motion || sc.acting || "").trim() || undefined,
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

      const visMatch = block.match(/\*{0,2}VISUAL\s*PROMPT\*{0,2}\s*:?\s*([^\n]+(?:\n(?!\*{0,2}(?:CAMERA|CHARACTER\s*MOTION|MOTION|ACTING|DIALOGUE|LOCATION|SOUND|---))[^\n]+)*)/i);
      const camMatch = block.match(/\*{0,2}CAMERA\s*(?:MOVE)?\*{0,2}\s*:?\s*([^\n]+)/i);
      const motionMatch = block.match(/\*{0,2}(?:CHARACTER\s*MOTION|MOTION|ACTING|POSE)\*{0,2}\s*:?\s*([^\n]+)/i);
      const locMatch = block.match(/\*{0,2}LOCATION\*{0,2}\s*:?\s*([^\n]+)/i);

      const dialogues: StoryScene["dialogues"] = [];
      let inDialogue = false;
      for (const ln of lines) {
        const cleanLn = ln.replace(/^\*\*|\*\*$/g, "").trim();
        if (/^DIALOGUE\s*:?$/i.test(cleanLn)) {
          inDialogue = true;
          continue;
        }
        if (/^(VISUAL PROMPT|CAMERA MOVE|CHARACTER MOTION|MOTION|ACTING|LOCATION|---|###)/i.test(cleanLn)) {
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
        characterMotion: motionMatch ? motionMatch[1].replace(/\*\*/g, "").trim() || undefined : undefined,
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
