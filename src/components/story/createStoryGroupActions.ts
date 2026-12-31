import { ShotDivision, StoryScene } from "../../types/studio";
import { sortScenesByParentGroup } from "../../utils/storyboard";

export function createStoryGroupActions(ctx: any) {
  const {
    activeSceneId,
    audience,
    bibleCharacterNames,
    defaultDialogueLang,
    insertSceneAfter,
    language,
    onChangeScenes,
    promptInput,
    reindexScenes,
    scenes,
    scrollToScene,
    setActiveSceneId,
    setCollapsedSceneKeys,
  } = ctx;

  const addSceneToGroup = (groupKey: number) => {
    const groupItems = scenes.filter(
      (x: any) => (x.shotNumber && x.shotNumber >= 1 ? x.shotNumber : 0) === groupKey
    );
    const lastScene = groupItems[groupItems.length - 1];
    const stamp = Date.now();
    const newScene: StoryScene = {
      id: `sc-${stamp}-${Math.random().toString(36).slice(2, 5)}`,
      sceneNumber: scenes.length + 1,
      shotNumber: groupKey > 0 ? groupKey : undefined,
      title:
        groupKey > 0
          ? `Scene ${groupKey} · Shot ${groupItems.length + 1}`
          : `Shot ${scenes.length + 1}`,
      location: lastScene?.location || audience.environment || "Modern Studio Interior",
      visualPrompt: "Cinematic medium shot, warm rim lighting, shallow depth of field",
      cameraMove: "Slow Dolly Push-In",
      durationSec: 6,
      dialogues: [
        {
          id: `dl-${stamp}`,
          speaker: lastScene?.dialogues[0]?.speaker || bibleCharacterNames[0] || "Narrator",
          emotion: "Natural",
          language: defaultDialogueLang,
          text:
            defaultDialogueLang === "bn"
              ? "এখানে নতুন শটের সংলাপ লিখুন..."
              : defaultDialogueLang === "hi"
              ? "यहाँ नए शॉट का संवाद लिखें..."
              : "Write spoken line here...",
        },
      ],
    };
    setCollapsedSceneKeys((prev: any) => ({ ...prev, [groupKey]: false }));
    insertSceneAfter(lastScene?.id || activeSceneId, newScene);
  };


  const moveSceneByDelta = (id: string, delta: -1 | 1) => {
    const idx = scenes.findIndex((s: any) => s.id === id);
    const targetIdx = idx + delta;
    if (idx < 0 || targetIdx < 0 || targetIdx >= scenes.length) return;
    const next = [...scenes];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    onChangeScenes(reindexScenes(next));
    setActiveSceneId(id);
    scrollToScene(id);
  };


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
    const activeScene = scenes.find((s: any) => s.id === activeSceneId);
    const nextNum = scenes.length + 1;
    const leadSpeaker = (audience.charactersSummary || "Lead").split(/[,(]/)[0].trim() || "Lead";
    const sPrompt = promptInput.trim() || shot?.beat || `Cinematic scene for ${audience.productName || "AI Film"}`;
    const newScene: StoryScene = {
      id: `sc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sceneNumber: nextNum,
      shotNumber: shot?.shotNumber ?? activeScene?.shotNumber,
      title: shot ? `Shot ${shot.shotNumber} — ${shot.act}` : `Shot ${nextNum}`,
      location: activeScene?.location || audience.environment || "Atmospheric cinematic setting",
      visualPrompt: `${sPrompt}${shot ? ` | Shot framing: ${shot.camera}` : ""}`,
      cameraMove: shot?.camera || "Slow Dolly Push-In",
      durationSec: shot?.durationSec || 6,
      dialogues: makeDialogueForLang(leadSpeaker, shot?.act || `Shot ${nextNum}`, defaultDialogueLang),
    };
    insertSceneAfter(activeSceneId, newScene);
  };


  return { addSceneToGroup, moveSceneByDelta, handleCreateSceneForShot, SAMPLE_CREATIVE_PROMPTS, makeDialogueForLang };
}
