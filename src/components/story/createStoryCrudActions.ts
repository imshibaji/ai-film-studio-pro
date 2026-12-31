import { StoryScene } from "../../types/studio";
import { confirmOverwrite } from "../../utils/contentGuard";
import { estimateShotDurationSec, formatMmSs, recomputeShotDivisionsTiming } from "../../utils/storyboard";

export function createStoryCrudActions(ctx: any) {
  const {
    activeSceneId,
    audience,
    defaultDialogueLang,
    formatShotLabel,
    insertSceneAfter,
    language,
    onChangeScenes,
    onChangeShotDivisions,
    reindexScenes,
    scenes,
    setActiveSceneId,
    setProcessStatus,
    shotDivisions,
  } = ctx;

  const addSceneAfter = (targetId: string | null = activeSceneId) => {
    const refScene = targetId ? scenes.find((s: any) => s.id === targetId) : undefined;
    const nextNum = scenes.length + 1;
    const stamp = Date.now();
    const newScene: StoryScene = {
      id: `sc-${stamp}-${Math.random().toString(36).slice(2, 5)}`,
      sceneNumber: nextNum,
      shotNumber: refScene?.shotNumber,
      title: refScene?.shotNumber
        ? `Scene ${refScene.shotNumber} · New Shot`
        : `Shot ${nextNum}`,
      location: refScene?.location || audience.environment || "Modern Studio Interior",
      visualPrompt: "Cinematic medium shot, warm rim lighting, shallow depth of field",
      cameraMove: "Slow Dolly In",
      durationSec: 6,
      dialogues: [
        {
          id: `dl-${stamp}`,
          speaker: refScene?.dialogues[0]?.speaker || "Narrator",
          emotion: "Natural",
          language: defaultDialogueLang,
          text:
            defaultDialogueLang === "bn"
              ? "এখানে নতুন শটের সংলাপ লিখুন..."
              : defaultDialogueLang === "hi"
              ? "यहाँ नए शॉट का संवाद लिखें..."
              : audience.ctaText || "Your story begins right here.",
        },
      ],
    };
    insertSceneAfter(targetId, newScene);
  };

  const addScene = () => addSceneAfter(activeSceneId);

  const removeScene = async (id: string) => {
    const target = scenes.find((s: any) => s.id === id);
    if (!target) return;
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `${formatShotLabel(target)} (${target.title})`,
      enLabel: `${formatShotLabel(target)} (${target.title})`,
      bnHint: "না/বাতিল চাপলে এই শটটি ডিলিট হবে না।",
      enHint: "Click Cancel to keep this shot.",
      danger: true,
    });
    if (!ok) return;
    const removedIdx = scenes.findIndex((s: any) => s.id === id);
    const nextList = reindexScenes(scenes.filter((s: any) => s.id !== id));
    onChangeScenes(nextList);
    if (activeSceneId === id) {
      const fallback = nextList[Math.min(Math.max(removedIdx, 0), nextList.length - 1)];
      setActiveSceneId(fallback?.id || null);
    }
  };

  const updateScene = (id: string, patch: Partial<StoryScene>) => {
    onChangeScenes(scenes.map((s: any) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addDialogue = (sceneId: string) => {
    const scene = scenes.find((s: any) => s.id === sceneId);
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
    field: "speaker" | "emotion" | "action" | "lookLabel" | "text" | "language",
    value: string
  ) => {
    const scene = scenes.find((s: any) => s.id === sceneId);
    if (!scene) return;
    updateScene(sceneId, {
      dialogues: scene.dialogues.map((d: any) =>
        d.id === dialogueId ? { ...d, [field]: value } : d
      ),
    });
  };

  const removeDialogue = async (sceneId: string, dialogueId: string) => {
    const scene = scenes.find((s: any) => s.id === sceneId);
    if (!scene) return;
    const line = scene.dialogues.find((d: any) => d.id === dialogueId);
    const ok = await confirmOverwrite(true, {
      language,
      bnLabel: `${line?.speaker || "সংলাপ"}: "${(line?.text || "").slice(0, 32)}"`,
      enLabel: `${line?.speaker || "Dialogue"}: "${(line?.text || "").slice(0, 32)}"`,
      bnHint: "না/বাতিল চাপলে এই সংলাপ লাইনটি মুছবে না।",
      enHint: "Click Cancel to keep this dialogue line.",
      danger: true,
    });
    if (!ok) return;
    updateScene(sceneId, {
      dialogues: scene.dialogues.filter((d: any) => d.id !== dialogueId),
    });
  };

  const moveDialogue = (
    sceneId: string,
    dialogueId: string,
    direction: "up" | "down"
  ) => {
    const scene = scenes.find((s: any) => s.id === sceneId);
    if (!scene) return;
    const idx = scene.dialogues.findIndex((d: any) => d.id === dialogueId);
    if (idx < 0) return;
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= scene.dialogues.length) return;
    const next = [...scene.dialogues];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    updateScene(sceneId, { dialogues: next });
  };

  const syncDivisionsTiming = (nextScenes: StoryScene[]) => {
    if (!onChangeShotDivisions || shotDivisions.length === 0) return;
    onChangeShotDivisions(recomputeShotDivisionsTiming(shotDivisions, nextScenes));
  };

  const autoCalcShotDuration = (scene: StoryScene) => {
    const est = estimateShotDurationSec(scene);
    const nextScenes = scenes.map((s: any) => (s.id === scene.id ? { ...s, durationSec: est } : s));
    onChangeScenes(nextScenes);
    syncDivisionsTiming(nextScenes);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `${formatShotLabel(scene)}-এর টাইম সেট হয়েছে: ${scene.durationSec}s → ${est}s (সিন টোটাল সিঙ্কড)`
          : `Set ${formatShotLabel(scene)} duration: ${scene.durationSec}s → ${est}s (Scene total synced)`,
    });
  };

  const autoCalcSceneDuration = (sceneKey: number) => {
    const oldTotal = scenes
      .filter((s: any) => (s.shotNumber || 0) === sceneKey)
      .reduce((sum: number, s: any) => sum + (Number(s.durationSec) || 0), 0);
    const nextScenes = scenes.map((s: any) =>
      (s.shotNumber || 0) === sceneKey ? { ...s, durationSec: estimateShotDurationSec(s) } : s
    );
    const newTotal = nextScenes
      .filter((s: any) => (s.shotNumber || 0) === sceneKey)
      .reduce((sum: number, s: any) => sum + (Number(s.durationSec) || 0), 0);
    onChangeScenes(nextScenes);
    syncDivisionsTiming(nextScenes);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `Scene ${sceneKey}-এর সব শটের টাইম ক্যালকুলেট হয়েছে: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`
          : `Calculated Scene ${sceneKey} duration: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`,
    });
  };

  const autoCalcAllDurations = () => {
    const oldTotal = scenes.reduce((sum: number, s: any) => sum + (Number(s.durationSec) || 0), 0);
    const nextScenes = scenes.map((s: any) => ({ ...s, durationSec: estimateShotDurationSec(s) }));
    const newTotal = nextScenes.reduce((sum: number, s: any) => sum + (Number(s.durationSec) || 0), 0);
    onChangeScenes(nextScenes);
    syncDivisionsTiming(nextScenes);
    setProcessStatus({
      phase: "ready",
      message:
        language === "bn"
          ? `${nextScenes.length}টি শটের টাইম ও Scene Division প্ল্যান আপডেট হয়েছে: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`
          : `Updated ${nextScenes.length} shots & Scene Division totals: ${formatMmSs(oldTotal)} → ${formatMmSs(newTotal)}`,
    });
  };


  return {
    addSceneAfter,
    addScene,
    removeScene,
    updateScene,
    addDialogue,
    updateDialogue,
    removeDialogue,
    moveDialogue,
    syncDivisionsTiming,
    autoCalcShotDuration,
    autoCalcSceneDuration,
    autoCalcAllDurations,
  };
}
