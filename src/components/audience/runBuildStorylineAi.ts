import { fmtTc } from "./audienceFlowHelpers";
import { ApiProviderConfig, AudienceProfile, Language, ShotDivision } from "../../types/studio";
import { confirmOverwrite } from "../../utils/contentGuard";
import { extractJsonObject, extractSceneObjectsFromText, generateWithLlm } from "../../utils/llm";
import { buildBasicStoryline, buildShotDivisions, getRecommendedSceneCount } from "./audienceFlowHelpers";

export interface RunBuildStorylineParams {
  overrideSceneCount?: number;
  language: Language;
  bn: boolean;
  profile: AudienceProfile;
  shotDivisions: ShotDivision[];
  customSceneCount: string;
  selectedLlm: ApiProviderConfig | undefined;
  activeModelId: string;
  setShotDivisions: (next: ShotDivision[]) => void;
  setAiStoryline: (val: string) => void;
  setBuildingPlan: (val: boolean) => void;
  setPlanStatus: (val: { phase: "idle" | "working" | "ready" | "fallback"; message: string }) => void;
}

export async function runBuildStorylineAndScenes(params: RunBuildStorylineParams): Promise<void> {
  const {
    overrideSceneCount,
    language,
    bn,
    profile,
    shotDivisions,
    customSceneCount,
    selectedLlm,
    activeModelId,
    setShotDivisions,
    setAiStoryline,
    setBuildingPlan,
    setPlanStatus,
  } = params;
    const hasExistingPlan = shotDivisions.length > 0;
    if (hasExistingPlan) {
      const ok = await confirmOverwrite(true, {
        language,
        bnLabel: `${shotDivisions.length}টি সিনের বর্তমান Scene Division Plan`,
        enLabel: `current Scene Division Plan (${shotDivisions.length} scenes)`,
        bnHint: "Cancel চাপলে আপনার বর্তমান সিন প্ল্যান ও স্টোরিলাইন অক্ষত থাকবে।",
        enHint: "Click Cancel to keep your current scene plan and storyline unchanged.",
      });
      if (!ok) return;
    }
    const total = Math.max(15, profile.durationSec || 60);
    const parsedCustom = Number(customSceneCount);
    const targetScenes = Math.max(1, Math.min(60, overrideSceneCount || (Number.isFinite(parsedCustom) && parsedCustom >= 1 ? Math.round(parsedCustom) : getRecommendedSceneCount(total))));
    const fallbackDivs = buildShotDivisions(
      total,
      profile.plotFlow || "",
      profile.productName || "AI Film",
      profile.environment || "",
      targetScenes
    );
    const fallbackStory = buildBasicStoryline(profile, language === "bn");

    if (!selectedLlm) {
      setAiStoryline(fallbackStory);
      setShotDivisions(fallbackDivs);
      setPlanStatus({
        phase: "fallback",
        message:
          language === "bn"
            ? "কোনো LLM প্রোভাইডার পাওয়া যায়নি — স্মার্ট লোকাল প্ল্যানার দিয়ে সিন প্ল্যান তৈরি হয়েছে।"
            : "No LLM provider configured — generated plan with local narrative divider.",
      });
      return;
    }

    setBuildingPlan(true);
    setPlanStatus({
      phase: "working",
      message:
        language === "bn"
          ? `${selectedLlm.name.split(" (")[0]} [${activeModelId}] দিয়ে গল্প বিশ্লেষণ ও সিন প্ল্যান তৈরি হচ্ছে...`
          : `Analyzing concept & building storyline + ${targetScenes} scene(s) via ${selectedLlm.name.split(" (")[0]} [${activeModelId}]...`,
    });

    try {
      const effectiveProvider: ApiProviderConfig = {
        ...selectedLlm,
        model: activeModelId || selectedLlm.model,
      };
      const baseContext = [
        `Title: ${profile.productName || "Untitled Film"}`,
        `Genre: ${profile.filmGenre || "Drama"}`,
        `Total Duration: ${total}s across ${targetScenes} scenes`,
        `Characters (${profile.characterCount || 2}): ${profile.charactersSummary || "Lead characters"}`,
        `Environment: ${profile.environment || "Cinematic setting"}`,
        `Logline: ${profile.storyOverview || ""}`,
        `Plot Flow: ${profile.plotFlow || ""}`,
        `Output Language: ${language === "bn" ? "Bengali (বাংলা)" : "English"}`,
      ].join("\n");

      const providerShort = selectedLlm.name.split(" (")[0];
      let totalTokens = 0;
      let providerUsed = selectedLlm.name;
      let modelUsed = activeModelId || selectedLlm.model;

      const runWithTimer = async (labelBn: string, labelEn: string, sys: string, usr: string, maxTokens = 4096) => {
        const startedAt = Date.now();
        const t = setInterval(() => {
          const secs = Math.round((Date.now() - startedAt) / 1000);
          setPlanStatus({
            phase: "working",
            message: language === "bn" ? `${labelBn} (${secs}s)...` : `${labelEn} (${secs}s)...`,
          });
        }, 1500);
        try {
          setPlanStatus({
            phase: "working",
            message: language === "bn" ? `${labelBn}...` : `${labelEn}...`,
          });
          const out = await generateWithLlm(effectiveProvider, sys, usr, undefined, {
            timeoutMs: 600_000,
            maxTokens,
          });
          totalTokens += out.estimatedTokens;
          providerUsed = out.providerUsed;
          modelUsed = out.modelUsed;
          return out.text;
        } finally {
          clearInterval(t);
        }
      };

      // Step 1: Compact Storyline request (no giant JSON risk)
      let finalStoryline = fallbackStory;
      try {
        const storyText = await runWithTimer(
          `${providerShort} স্টোরিলাইন তৈরি করছে (ধাপ ১)`,
          `${providerShort} drafting storyline (Step 1)`,
          "You are a film director. Write ONLY a concise 3-4 sentence story arc from Opening to Ending. No JSON, no headings, no commentary.",
          baseContext,
          1024
        );
        const cleanedStory = storyText.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
        if (cleanedStory.length > 20) finalStoryline = cleanedStory;
      } catch {
        // Keep fallback storyline and continue with scene chunks
      }

      // Step 2: Break scenes into small reliable chunks (max 3 scenes per request)
      const CHUNK_SIZE = 3;
      type RawScene = {
        sceneNumber?: number;
        act?: string;
        durationSec?: number;
        plannedShots?: number;
        camera?: string;
        beat?: string;
      };
      const collectedScenes: RawScene[] = [];
      let fallbackChunks = 0;

      for (let startIdx = 0; startIdx < targetScenes; startIdx += CHUNK_SIZE) {
        const endIdx = Math.min(targetScenes, startIdx + CHUNK_SIZE);
        const count = endIdx - startIdx;
        const chunkNo = Math.floor(startIdx / CHUNK_SIZE) + 1;
        const totalChunks = Math.ceil(targetScenes / CHUNK_SIZE);
        const avgDur = Math.max(8, Math.round(total / targetScenes));
        const prevScene = collectedScenes[collectedScenes.length - 1];
        const continuityNote = prevScene
          ? `Previous Scene #${startIdx}: "${prevScene.act || ""}" — ${prevScene.beat || ""}. Continue smoothly from there.`
          : "These are the opening scenes of the film.";

        const chunkSys = [
          "You are a film director returning STRICT JSON ONLY (no markdown fences, no commentary, no trailing commas).",
          `Return EXACTLY ${count} scene objects (sceneNumber ${startIdx + 1} to ${endIdx}).`,
          'Exact JSON format: {"scenes":[{"sceneNumber":1,"act":"Short Title","durationSec":20,"plannedShots":4,"camera":"Wide -> Pan -> Close-Up","beat":"One clear sentence"}]}',
        ].join(" ");

        const chunkUser = [
          baseContext,
          `Storyline: ${finalStoryline}`,
          continuityNote,
          `Generate ONLY Scenes ${startIdx + 1} through ${endIdx} (each ~${avgDur}s).`,
        ].join("\n");

        let chunkScenes: RawScene[] = [];
        try {
          const chunkText = await runWithTimer(
            `${providerShort} সিন ${startIdx + 1}–${endIdx} তৈরি করছে (চাঙ্ক ${chunkNo}/${totalChunks})`,
            `${providerShort} building scenes ${startIdx + 1}–${endIdx} (chunk ${chunkNo}/${totalChunks})`,
            chunkSys,
            chunkUser,
            3072
          );
          try {
            const parsedChunk = extractJsonObject<{ scenes?: RawScene[] }>(chunkText);
            if (Array.isArray(parsedChunk.scenes) && parsedChunk.scenes.length > 0) {
              chunkScenes = parsedChunk.scenes;
            }
          } catch {
            // Resilient per-object recovery even if one bracket or comma is broken
            chunkScenes = extractSceneObjectsFromText<RawScene>(chunkText);
          }
          if (chunkScenes.length === 0) {
            chunkScenes = extractSceneObjectsFromText<RawScene>(chunkText);
          }
        } catch {
          chunkScenes = [];
        }

        if (chunkScenes.length === 0) {
          fallbackChunks++;
          for (let j = startIdx; j < endIdx; j++) {
            const fb = fallbackDivs[j % fallbackDivs.length];
            collectedScenes.push({
              sceneNumber: j + 1,
              act: fb?.act || `Scene ${j + 1}`,
              durationSec: fb?.durationSec || avgDur,
              plannedShots: fb?.suggestedScenes || 3,
              camera: fb?.camera || "Wide Establishing → Slow Pan → Close-Up",
              beat: fb?.beat || "",
            });
          }
        } else {
          for (let k = 0; k < count; k++) {
            const sc = chunkScenes[k];
            const fb = fallbackDivs[(startIdx + k) % fallbackDivs.length];
            if (sc) {
              collectedScenes.push(sc);
            } else {
              collectedScenes.push({
                sceneNumber: startIdx + k + 1,
                act: fb?.act || `Scene ${startIdx + k + 1}`,
                durationSec: fb?.durationSec || avgDur,
                plannedShots: fb?.suggestedScenes || 3,
                camera: fb?.camera || "Wide Establishing → Slow Pan → Close-Up",
                beat: fb?.beat || "",
              });
            }
          }
        }
      }

      if (fallbackChunks === Math.ceil(targetScenes / CHUNK_SIZE)) {
        throw new Error("All scene chunks failed to return valid JSON");
      }

      let cursor = 0;
      const aiDivs: ShotDivision[] = collectedScenes.map((sc, i) => {
        const dur = Math.max(8, Math.round(Number(sc.durationSec) || total / collectedScenes.length));
        const start = cursor;
        cursor += dur;
        return {
          shotNumber: i + 1,
          act: String(sc.act || `Scene ${i + 1}`).trim(),
          timecode: `${fmtTc(start)}–${fmtTc(cursor)}`,
          durationSec: dur,
          suggestedScenes: Math.max(2, Math.min(8, Number(sc.plannedShots) || Math.round(dur / 4.5))),
          camera: String(sc.camera || "Wide Establishing → Slow Pan → Close-Up").trim(),
          beat: String(sc.beat || "").trim() || fallbackDivs[i % fallbackDivs.length]?.beat || "",
        };
      });

      setAiStoryline(finalStoryline);
      setShotDivisions(aiDivs);
      setPlanStatus({
        phase: "ready",
        message:
          language === "bn"
            ? fallbackChunks > 0
              ? `সম্পন্ন! ${providerUsed} [${modelUsed}] দিয়ে চাঙ্ক আকারে ${aiDivs.length}টি সিন তৈরি হয়েছে (${fallbackChunks}টি চাঙ্ক লোকাল প্ল্যানার থেকে পূরণ, ~${totalTokens} tokens)।`
              : `সম্পন্ন! ${providerUsed} [${modelUsed}] দিয়ে চাঙ্ক আকারে স্টোরিলাইন ও ${aiDivs.length}টি সিন প্ল্যান তৈরি হয়েছে (~${totalTokens} tokens)।`
            : fallbackChunks > 0
            ? `Done! Built ${aiDivs.length} scene(s) in chunks with ${providerUsed} [${modelUsed}] (${fallbackChunks} chunk filled by smart fallback, ~${totalTokens} tokens).`
            : `Done! Built storyline & ${aiDivs.length} scene(s) in chunks with ${providerUsed} [${modelUsed}] (~${totalTokens} tokens).`,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      setAiStoryline(fallbackStory);
      setShotDivisions(fallbackDivs);
      setPlanStatus({
        phase: "fallback",
        message:
          language === "bn"
            ? `${selectedLlm.name.split(" (")[0]} সমস্যা (${reason.slice(0, 120)}) — স্মার্ট লোকাল প্ল্যানার দিয়ে ${fallbackDivs.length}টি সিন তৈরি হয়েছে।`
            : `${selectedLlm.name.split(" (")[0]} issue (${reason.slice(0, 120)}) — built ${fallbackDivs.length} scene(s) with smart local planner.`,
      });
    } finally {
      setBuildingPlan(false);
    }
}
