import React, { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, Sparkles, Copy, Check } from "lucide-react";
import { usePersistedState } from "../../hooks/usePersistedState";

interface PromptTemplateItem {
  id: string;
  titleBn: string;
  titleEn: string;
  whenToUseBn: string;
  whenToUseEn: string;
  positiveEn: string;
  negativeEn: string;
  settingsHint: string;
  size: string;
  cfgScale: number;
  steps: number;
}

const PROMPT_TEMPLATES: PromptTemplateItem[] = [
  {
    id: "photoreal_master_sheet",
    titleBn: "১. মাস্টার ক্যারেক্টার শিট: ফ্রন্ট ফেস + ফুল-বডি ৩-ভিউ (ডিফল্ট)",
    titleEn: "1. Master Character Sheet: Front Face + Full-Body 3-View (Default)",
    whenToUseBn:
      "একই ছবিতে বাম দিকে বড় ফ্রন্ট ফেস ক্লোজ-আপ (ফেস লক ও রিইউজের জন্য) এবং ডান দিকে মাথা-থেকে-পা ৩-ভিউ (Front, Side, Back) — দুটোই রিয়েল ফোটোরিয়েল স্টাইলে।",
    whenToUseEn:
      "Combines a large sharp front-facing face close-up on the left (for ID & reuse) AND a full-body 3-view turnaround (front, side, back) on the right in one real studio photo.",
    positiveEn:
      "Real-life studio photography master character reference sheet on seamless neutral gray cyclorama combining BOTH: a large crisp front-facing head-and-shoulders close-up portrait on the left (for face ID and reuse) AND a horizontal full-body 3-view lineup on the right (front view, side profile view, and back view) of the exact same real human actor, head-to-toe including footwear, natural skin pores, sharp focused eyes, natural human proportions, even softbox studio lighting",
    negativeEn:
      "cartoon, anime, illustration, painting, comic, drawing, 3d render, cgi, plastic skin, blurry face, deformed face, deformed hands, extra fingers, extra leg, extra limb, cropped feet, overlapping bodies, morphing identity, watermark, text",
    settingsHint: "1280×720 (16:9 HD) · 30 steps · CFG 5.0 · DPM++ 2M Karras",
    size: "1280x720",
    cfgScale: 5.0,
    steps: 30,
  },
  {
    id: "photoreal_full_body_sheet",
    titleBn: "১ক. শুধু ফুল-বডি ৩-ভিউ ক্যারেক্টার শিট",
    titleEn: "1a. Full-Body 3-View Turnaround Sheet Only",
    whenToUseBn:
      "শুধুমাত্র মাথা-থেকে-পা ৩-ভিউ (Front, Side Profile ও Back View) চাইলে এটি ব্যবহার করুন।",
    whenToUseEn:
      "Use when you want only the horizontal 3-view full-body turnaround without the side portrait.",
    positiveEn:
      "Real-life studio photography full-body character turnaround sheet, horizontal 3-view lineup side-by-side on seamless neutral gray cyclorama: full-body front view, side profile view, and back view of the exact same real human actor, head-to-toe including footwear, natural skin pores, sharp focused face, natural human proportions, even softbox studio lighting, 50mm lens",
    negativeEn:
      "cartoon, anime, illustration, painting, comic, drawing, 3d render, cgi, plastic skin, blurry face, deformed face, deformed hands, extra fingers, extra leg, extra limb, cropped feet, overlapping bodies, morphing identity, watermark, text",
    settingsHint: "1216×704 (16:9) · 30 steps · CFG 5.0 · DPM++ 2M Karras",
    size: "1216x704",
    cfgScale: 5.0,
    steps: 30,
  },
  {
    id: "photoreal_base_portrait",
    titleBn: "১খ. সিঙ্গেল ফোটোরিয়েল ক্লোজ-আপ পোর্ট্রেট (Face Lock রেফারেন্স)",
    titleEn: "1b. Single Photoreal Close-Up Portrait (Face Lock Ref)",
    whenToUseBn:
      "IP-Adapter Plus Face XL-এ মুখ লক করার জন্য আলাদা ক্লোজ-আপ রেফারেন্স ছবি লাগলে এটি ব্যবহার করুন।",
    whenToUseEn:
      "Optional single head-and-shoulders close-up when you want maximum facial detail for IP-Adapter Plus Face XL identity locking.",
    positiveEn:
      "RAW candid studio portrait photograph, single person, head and shoulders close-up, looking straight at camera, natural skin pores, sharp expressive eyes, calm neutral expression, clean soft gray backdrop, soft key light, 85mm portrait lens",
    negativeEn:
      "cartoon, anime, illustration, painting, 3d render, plastic skin, blurry face, character sheet, multiple views, split screen, deformed hands, watermark, text",
    settingsHint: "832×1216 · 30 steps · CFG 5.0 · DPM++ 2M Karras",
    size: "832x1216",
    cfgScale: 5.0,
    steps: 30,
  },
  {
    id: "photoreal_full_body",
    titleBn: "২. সিঙ্গেল ফুল-বডি আউটফিট শট (IP-Adapter Face সহ)",
    titleEn: "2. Single Full-Body Outfit Shot (with IP-Adapter Face)",
    whenToUseBn:
      "পোর্ট্রেটটি IP-Adapter Plus Face XL রেফারেন্সে দিয়ে (weight 0.65–0.80) পুরো শরীরের পোশাক, জুতা ও দাঁড়ানোর পোজ তৈরি করতে ব্যবহার করুন।",
    whenToUseEn:
      "Use after locking the base portrait via IP-Adapter Plus Face XL (weight 0.65–0.80) to generate full-body outfit and standing pose cleanly.",
    positiveEn:
      "RAW full-body studio photograph, single person standing naturally on two legs, exact face consistency, wearing traditional outfit, full head-to-toe framing, clean matte gray studio floor, soft even lighting, 50mm prime lens",
    negativeEn:
      "extra leg, extra limb, three legs, bad anatomy, cropped feet, cartoon, anime, character sheet, multiple views, blurry face, watermark, text",
    settingsHint: "832×1216 · 30 steps · CFG 5.0 · IP-Adapter 0.70",
    size: "832x1216",
    cfgScale: 5.0,
    steps: 30,
  },
  {
    id: "closeup_bindi_lock",
    titleBn: "৩. ক্লোজ-আপ ইমোশনাল শট (বিন্দি ও ফেস ডিটেইল লক)",
    titleEn: "3. Close-Up Emotional Shot (Bindi & Face Detail Lock)",
    whenToUseBn:
      "বিন্দি/টিপ যেন ভ্রুর মাঝখান থেকে সরে না যায়—তার জন্য স্পষ্ট পজিশন প্রম্পটে ও ভুল অবস্থান নেগেটিভে রাখুন।",
    whenToUseEn:
      "Keeps a bindi centered between the eyebrows and preserves subtle facial emotion across dramatic dialogue shots.",
    positiveEn:
      "Cinematic close-up photograph, young Bengali woman, a single small round red bindi centered strictly between her eyebrows on forehead, subtle tearful eyes, warm window key light, shallow depth of field, 85mm anamorphic lens",
    negativeEn:
      "misplaced bindi, multiple bindis, off-center forehead mark, morphing face, cartoon, plastic skin, blurry eyes, watermark, text",
    settingsHint: "1216×704 · 28 steps · CFG 5.0 · Strength 0.35–0.42 (img2img)",
    size: "1216x704",
    cfgScale: 5.0,
    steps: 28,
  },
  {
    id: "empty_location_plate",
    titleBn: "৪. মানুষ ছাড়া লোকেশন / ব্যাকগ্রাউন্ড প্লেট",
    titleEn: "4. Empty Location / Background Plate",
    whenToUseBn:
      "আগে ফাঁকা ঘর বা রাস্তার ব্যাকগ্রাউন্ড বানিয়ে নিন—পরে একই লোকেশনে সব শটের কন্টিনিউয়েশন বজায় রাখা সহজ হয়।",
    whenToUseEn:
      "Generate an empty set plate first so every shot in the scene shares the exact same architecture, furniture, and lighting.",
    positiveEn:
      "Wide establishing architectural photograph, empty modern high-rise apartment living room at night, floor-to-ceiling glass window overlooking city lights, warm practical floor lamp, straight horizon, 24mm lens",
    negativeEn:
      "people, person, human, crowd, distorted perspective, warped furniture, cartoon, blurry, watermark, text",
    settingsHint: "1216×704 · 28 steps · CFG 5.5",
    size: "1216x704",
    cfgScale: 5.5,
    steps: 28,
  },
  {
    id: "hero_prop_macro",
    titleBn: "৫. হিরো প্রপ ম্যাক্রো স্টুডিও শট",
    titleEn: "5. Hero Prop Macro Studio Shot",
    whenToUseBn:
      "গল্পের গুরুত্বপূর্ণ বস্তু (যেমন চিঠি, আংটি, প্রদীপ, ঘড়ি) আলাদাভাবে ডিটেইলসহ তৈরি করতে।",
    whenToUseEn:
      "Creates a crisp studio reference of a key story object (ring, letter, brass lamp, pocket watch).",
    positiveEn:
      "Macro studio product photograph, antique brass pocket watch resting on dark matte slate surface, fine scratches and warm patina, soft directional rim light, razor sharp focus, 100mm macro lens",
    negativeEn:
      "hands, fingers, person, cluttered background, cartoon, blurry, watermark, text",
    settingsHint: "1024×1024 · 28 steps · CFG 5.0",
    size: "1024x1024",
    cfgScale: 5.0,
    steps: 28,
  },
  {
    id: "inpaint_fix_limb",
    titleBn: "৬. ইনপেইন্ট ফিক্স (এক্সট্রা পা বা ভুল অংশ মোছা)",
    titleEn: "6. Inpaint Region Fix (Remove Extra Leg / Bad Limb)",
    whenToUseBn:
      "Draw Things-এ শুধু ভুল পা/হাতের ওপর Mask Brush চালান। প্রম্পটে 'remove extra leg' না লিখে ওই জায়গায় শুধু কী থাকা উচিত (যেমন ফ্লোর/দেওয়াল) তাই লিখুন।",
    whenToUseEn:
      "In Draw Things, mask ONLY the extra limb + slight margin. Never write 'remove extra leg' — describe only the clean surface that should replace it.",
    positiveEn:
      "Clean natural wooden floor, subtle soft shadow, seamless room floor texture matching surrounding lighting",
    negativeEn:
      "extra leg, extra limb, third leg, foot, shoe, deformed anatomy, seam, blurry patch, watermark",
    settingsHint: "Strength 0.80–0.90 · Mask Blur 12 (Draw Things Canvas)",
    size: "1024x1024",
    cfgScale: 5.5,
    steps: 24,
  },
];

interface Props {
  bn: boolean;
  onApplyTemplate: (tpl: {
    positive: string;
    negative: string;
    size: string;
    cfgScale: number;
    steps: number;
  }) => void;
}

export const PromptLearningTemplatesPanel: React.FC<Props> = ({ bn, onApplyTemplate }) => {
  const [open, setOpen] = usePersistedState<boolean>("afas_img_prompt_tpl_open_v1", false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  return (
    <div className="rounded-lg border border-slate-700/80 bg-slate-900/70">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-100 hover:text-teal-200"
      >
        <span className="inline-flex items-center gap-1.5">
          <BookOpen className="h-3.5 w-3.5 text-teal-400" />
          {bn
            ? "প্রম্পট লার্নিং ও টেমপ্লেট (বাংলা + ইংরেজি গাইড)"
            : "Prompt Learning & Templates (BN + EN Guide)"}
        </span>
        {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="space-y-2.5 border-t border-slate-800 p-3">
          <p className="text-[10.5px] leading-relaxed text-slate-300">
            {bn
              ? "পজিটিভ ও নেগেটিভ প্রম্পট সবসময় আলাদা রাখুন। যেকোনো টেমপ্লেটে 'Apply' চাপলে পজিটিভ, নেগেটিভ এবং সঠিক সাইজ/CFG/Steps আলাদাভাবে সেট হবে।"
              : "Always keep Positive and Negative prompts separate. Clicking 'Apply' fills both fields and recommended Size/CFG/Steps independently."}
          </p>

          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {PROMPT_TEMPLATES.map((t) => (
              <div
                key={t.id}
                className="space-y-1.5 rounded-lg border border-slate-700/80 bg-slate-950/75 p-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-slate-100">
                      {bn ? t.titleBn : t.titleEn}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {bn ? t.whenToUseBn : t.whenToUseEn}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onApplyTemplate({
                        positive: t.positiveEn,
                        negative: t.negativeEn,
                        size: t.size,
                        cfgScale: t.cfgScale,
                        steps: t.steps,
                      })
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/15 px-2 py-1 text-[10px] font-semibold text-teal-200 hover:bg-teal-500/25"
                  >
                    <Sparkles className="h-3 w-3" />
                    {bn ? "ব্যবহার করুন" : "Apply"}
                  </button>
                </div>

                <div className="rounded border border-emerald-500/25 bg-emerald-950/20 px-2 py-1">
                  <div className="flex items-center justify-between text-[9.5px] font-semibold text-emerald-300">
                    <span>POSITIVE (EN)</span>
                    <button
                      type="button"
                      onClick={() => copy(`${t.id}-pos`, t.positiveEn)}
                      className="inline-flex items-center gap-0.5 text-emerald-300/80 hover:text-emerald-200"
                    >
                      {copiedId === `${t.id}-pos` ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                      {copiedId === `${t.id}-pos` ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="mt-0.5 font-mono text-[9.5px] leading-snug text-emerald-100/90">
                    {t.positiveEn}
                  </p>
                </div>

                <div className="rounded border border-rose-500/25 bg-rose-950/20 px-2 py-1">
                  <div className="flex items-center justify-between text-[9.5px] font-semibold text-rose-300">
                    <span>NEGATIVE (EN)</span>
                    <button
                      type="button"
                      onClick={() => copy(`${t.id}-neg`, t.negativeEn)}
                      className="inline-flex items-center gap-0.5 text-rose-300/80 hover:text-rose-200"
                    >
                      {copiedId === `${t.id}-neg` ? <Check className="h-2.5 w-2.5" /> : <Copy className="h-2.5 w-2.5" />}
                      {copiedId === `${t.id}-neg` ? "Copied" : "Copy"}
                    </button>
                  </div>
                  <p className="mt-0.5 font-mono text-[9.5px] leading-snug text-rose-100/90">
                    {t.negativeEn}
                  </p>
                </div>

                <p className="font-mono text-[9.5px] text-teal-300">
                  {bn ? "Draw Things টিপস: " : "Draw Things: "}
                  {t.settingsHint}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
