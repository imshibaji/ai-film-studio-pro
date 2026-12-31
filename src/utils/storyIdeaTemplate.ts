import { AudienceProfile, Language, StoryScene } from "../types/studio";

export function buildStarterScenesFromAudience(
  audience: AudienceProfile,
  language: Language
): { generated: StoryScene[]; lang: string; topic: string } {
    const lang = audience.storyLanguage || (language === "bn" ? "bn" : "en");
    const topic = audience.productName || audience.brandName || "Untitled AI Film";
    const envHint = audience.environment || "Atmospheric cinematic setting";
    const charHint = audience.charactersSummary || `${audience.characterCount || 2} main characters`;
    const mood = audience.tone || "Cinematic";
    const ctaLine = audience.ctaEnabled && audience.ctaText?.trim() ? ` CTA: ${audience.ctaText.trim()}` : "";

    const generated: StoryScene[] =
      lang === "bn"
        ? [
            {
              id: `sc-auto-1-${Date.now()}`,
              sceneNumber: 1,
              title: `সূচনা: ${topic}`,
              location: "ভোরের শহর / আবছা সিনেম্যাটিক আলো",
              visualPrompt: `Cinematic wide establishing shot for "${topic}" set in ${envHint}, featuring ${charHint}, ${mood} atmosphere, 35mm anamorphic lens`,
              cameraMove: "Slow Aerial Push In",
              durationSec: 6,
              dialogues: [
                {
                  id: `dl-auto-1-${Date.now()}`,
                  speaker: "ন্যারেটর",
                  emotion: "রহস্যময়",
                  text: `এই গল্পের শুরু যেখানে "${topic}" সবার দৃষ্টিভঙ্গি বদলে দিতে চলেছে...`,
                },
              ],
            },
            {
              id: `sc-auto-2-${Date.now()}`,
              sceneNumber: 2,
              title: "মূল দ্বন্দ্ব ও ক্লাইম্যাক্স",
              location: "ড্রামাটিক লাইটিং ইনডোর/আউটডোর",
              visualPrompt: `Expressive close-up character shot matching "${topic}", ${mood} contrast lighting, shallow depth of field`,
              cameraMove: "Orbit Handheld Track",
              durationSec: 8,
              dialogues: [
                {
                  id: `dl-auto-2-${Date.now()}`,
                  speaker: "মুখ্য চরিত্র",
                  emotion: "আবেগপ্রবণ",
                  text: `আমরা যদি এখনই চেষ্টা না করি, তাহলে এই সুযোগ আর কখনো ফিরে আসবে না।${ctaLine}`,
                },
              ],
            },
          ]
        : lang === "hi"
        ? [
            {
              id: `sc-auto-1-${Date.now()}`,
              sceneNumber: 1,
              title: `शुरुआत: ${topic}`,
              location: "सिनेमैटिक शहर का सुबह का दृश्य",
              visualPrompt: `Cinematic wide establishing shot for "${topic}", ${mood} lighting, 35mm film grain`,
              cameraMove: "Slow Dolly In",
              durationSec: 6,
              dialogues: [
                {
                  id: `dl-auto-1-${Date.now()}`,
                  speaker: "सूत्रधार",
                  emotion: "गंभीर",
                  text: `यह कहानी है "${topic}" की, जहाँ हर मोड़ पर एक नया रहस्य इंतज़ार कर रहा है...`,
                },
              ],
            },
            {
              id: `sc-auto-2-${Date.now()}`,
              sceneNumber: 2,
              title: "मुख्य मोड़ और चरम",
              location: "ड्रामैटिक लाइटिंग",
              visualPrompt: `Close-up emotional hero shot for "${topic}", ${mood} mood, anamorphic bokeh`,
              cameraMove: "Orbit Pan",
              durationSec: 8,
              dialogues: [
                {
                  id: `dl-auto-2-${Date.now()}`,
                  speaker: "मुख्य किरदार",
                  emotion: "जोशपूर्ण",
                  text: `अब पीछे हटने का समय नहीं है—हमें यह कहानी पूरी करनी ही होगी।${ctaLine}`,
                },
              ],
            },
          ]
        : [
            {
              id: `sc-auto-1-${Date.now()}`,
              sceneNumber: 1,
              title: `Opening Act: ${topic}`,
              location: "Atmospheric establishing location at golden/blue hour",
              visualPrompt: `Cinematic wide establishing shot for "${topic}", ${mood} tone, 35mm anamorphic lens, rich depth`,
              cameraMove: "Slow Aerial Push In",
              durationSec: 6,
              dialogues: [
                {
                  id: `dl-auto-1-${Date.now()}`,
                  speaker: "Narrator",
                  emotion: "Intriguing",
                  text: `Every unforgettable film starts with a single moment—this is the story of ${topic}.`,
                },
              ],
            },
            {
              id: `sc-auto-2-${Date.now()}`,
              sceneNumber: 2,
              title: "Turning Point & Climax",
              location: "High-contrast dramatic setting",
              visualPrompt: `Expressive close-up character frame for "${topic}", ${mood} color grade, cinematic rim light`,
              cameraMove: "Orbit Track Right",
              durationSec: 8,
              dialogues: [
                {
                  id: `dl-auto-2-${Date.now()}`,
                  speaker: "Lead",
                  emotion: "Determined",
                  text: `If we don't take this leap right now, we'll never know what was possible.${ctaLine}`,
                },
              ],
            },
          ];

  return { generated, lang, topic };
}
