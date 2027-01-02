import { GuideLang } from "./promptGuideData";

export const LORA_GUIDE_HEADER: Record<
  GuideLang,
  { heading: string; subtitle: string; syntaxLabel: string; drawThingsSyntax: string; a1111Syntax: string }
> = {
  en: {
    heading: "LoRA Usage Guide (SDXL · FLUX · Draw Things · A1111/Forge)",
    subtitle:
      "When to use LoRAs, why images disfigure when misused, safe weight ranges, and where to find exact trigger words. Cloud APIs (Imagen, Gemini, Ideogram) do not use LoRAs.",
    syntaxLabel: "How to apply Trigger Words & LoRA syntax",
    drawThingsSyntax: "Draw Things HTTP: Select LoRA + Weight inside Draw Things app → put ONLY the trigger word in Positive Prompt.",
    a1111Syntax: "A1111 / Forge API: <lora:model_name:0.55> trigger_word, your scene prompt...",
  },
  bn: {
    heading: "LoRA ব্যবহারের সম্পূর্ণ গাইড (SDXL · FLUX · Draw Things · A1111/Forge)",
    subtitle:
      "কখন LoRA ব্যবহার করবেন, কেন ছবি বিগড়ে যায়, নিরাপদ Weight কত, এবং Trigger Word কোথায় পাবেন। Cloud API (Imagen, Gemini, Ideogram)-এ LoRA লাগে না।",
    syntaxLabel: "Trigger Word ও LoRA লেখার নিয়ম",
    drawThingsSyntax: "Draw Things HTTP: LoRA ও Weight Draw Things অ্যাপের ভেতরে সেট করুন → অ্যাপের Positive Prompt-এ শুধু Trigger Word দিন।",
    a1111Syntax: "A1111 / Forge API: <lora:model_name:0.55> trigger_word, আপনার সিন প্রম্পট...",
  },
  hi: {
    heading: "LoRA उपयोग गाइड (SDXL · FLUX · Draw Things · A1111/Forge)",
    subtitle:
      "LoRA कब इस्तेमाल करें, तस्वीर क्यों बिगड़ती है, सही Weight कितना रखें और Trigger Word कहाँ से पाएँ। Cloud API में LoRA नहीं लगता।",
    syntaxLabel: "Trigger Word और LoRA सिंटैक्स",
    drawThingsSyntax: "Draw Things HTTP: LoRA और Weight ऐप के अंदर चुनें → Positive Prompt में सिर्फ़ Trigger Word लिखें।",
    a1111Syntax: "A1111 / Forge API: <lora:model_name:0.55> trigger_word, आपका सीन प्रॉम्प्ट...",
  },
};

export const LORA_GUIDE_CARDS: Array<{
  title: Record<GuideLang, string>;
  body: Record<GuideLang, string>;
  badge: string;
}> = [
  {
    badge: "Base Match",
    title: {
      en: "1. Match Exact Base Architecture",
      bn: "১. সঠিক বেস মডেল মিলান",
      hi: "1. सही बेस मॉडल मिलाएँ",
    },
    body: {
      en: "SD 1.5 LoRA ONLY works on SD 1.5. SDXL LoRA ONLY on SDXL. FLUX LoRA ONLY on FLUX. Mixing them always causes severe distortion.",
      bn: "SD 1.5 LoRA শুধু SD 1.5-এ, SDXL LoRA শুধু SDXL-এ, আর FLUX LoRA শুধু FLUX-এ ব্যবহার করুন। ভুল মডেলে দিলে ছবি সম্পূর্ণ বিকৃত হয়।",
      hi: "SD 1.5 LoRA सिर्फ़ SD 1.5 पर, SDXL सिर्फ़ SDXL पर और FLUX सिर्फ़ FLUX पर चलाएँ—मिक्स करने से तस्वीर बिगड़ती है।",
    },
  },
  {
    badge: "0.40 – 0.75",
    title: {
      en: "2. Safe Weight & Max 1–2 LoRAs",
      bn: "২. নিরাপদ Weight ও সর্বোচ্চ ১–২টি LoRA",
      hi: "2. सही Weight व अधिकतम 1–2 LoRA",
    },
    body: {
      en: "Start at 0.50. Raise to 0.65–0.75 if weak; drop to 0.30–0.45 if faces/hands distort. Never stack 3+ LoRAs together and keep SDXL CFG at 4.5–6.0.",
      bn: "0.50 থেকে শুরু করুন। প্রভাব কম হলে 0.65–0.75, আর মুখ/হাত বিগড়ে গেলে 0.30–0.45 করুন। একসঙ্গে ৩টির বেশি LoRA চালাবেন না এবং SDXL CFG 4.5–6.0 রাখুন।",
      hi: "0.50 से शुरू करें। कम लगे तो 0.65–0.75, और बिगड़ने लगे तो 0.30–0.45 रखें। 3+ LoRA एक साथ न लगाएँ।",
    },
  },
  {
    badge: "When to Use",
    title: {
      en: "3. When You Actually Need LoRA",
      bn: "৩. কখন LoRA দরকার পড়ে",
      hi: "3. LoRA कब ज़रूरी है",
    },
    body: {
      en: "Use for locked character identity, repeatable art style (2D comic, film grain), specific traditional outfits, or speed-up LoRAs (DMD2 4-step / Lightning 8-step). Skip if your base model already looks photoreal.",
      bn: "নির্দিষ্ট ক্যারেক্টার, স্থায়ী স্টাইল (কমিক, ফিল্ম গ্রেইন), বিশেষ পোশাক বা স্পিড বাড়াতে (DMD2 / Lightning) LoRA নিন। বেস মডেল নিজেই ভালো ফোটোরিয়েল দিলে অকারণে LoRA লাগাবেন না।",
      hi: "निश्चित किरदार, तय आर्ट स्टाइल, ख़ास कपड़े या स्पीड बढ़ाने (DMD2 / Lightning) के लिए ही LoRA लें—वरना बेस मॉडल ही काफ़ी है।",
    },
  },
  {
    badge: "Trigger Words",
    title: {
      en: "4. Where to Find Trigger Words",
      bn: "৪. Trigger Word ও সেটিংস কোথায় পাবেন",
      hi: "4. Trigger Word कहाँ से पाएँ",
    },
    body: {
      en: "Civitai: check right-hand panel for Base Model, Trigger Words, and sample image 'i' button. Hugging Face: check the README.md model card for exact keywords and recommended weight.",
      bn: "Civitai: ডানপাশের প্যানেলে Base Model ও Trigger Words দেখুন, এবং ছবির 'i' বাটনে আসল প্রম্পট দেখুন। Hugging Face: README.md (Model Card)-এ সব ডিটেইলস থাকে।",
      hi: "Civitai पर दाईं तरफ़ Base Model और Trigger Words देखें, या गैलरी की 'i' बटन से असली प्रॉम्प्ट देखें। Hugging Face पर README.md पढ़ें।",
    },
  },
];
