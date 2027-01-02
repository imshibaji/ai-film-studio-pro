import { GuideLang, PromptTemplateEntry } from "./promptGuideData";

export interface EngineGuideCard {
  id: string;
  name: string;
  styleTag: string;
  summary: Record<GuideLang, string>;
  negativeRule: Record<GuideLang, string>;
  bestParams: string;
}

export const ENGINE_GUIDES: EngineGuideCard[] = [
  {
    id: "sdxl",
    name: "SDXL / Juggernaut XL",
    styleTag: "Tag + Slot",
    summary: {
      en: "Short comma-separated visual keywords (subject, face, outfit, light, lens). Single close-up portrait gives sharp realistic skin.",
      bn: "ছোট কমা-সেপারেটেড কি-ওয়ার্ড (সাবজেক্ট, মুখ, পোশাক, লাইট, লেন্স)। সিঙ্গেল ক্লোজ-আপ পোর্ট্রেটে ত্বক ও চোখ সবচেয়ে শার্প আসে।",
      hi: "छोटे कॉमा-सेपरेटेड कीवर्ड (विषय, चेहरा, कपड़े, लाइट, लेंस)। सिंगल क्लोज़-अप पोर्ट्रेट में त्वचा सबसे शार्प आती है।",
    },
    negativeRule: {
      en: "Required — keep strictly in Negative field.",
      bn: "দরকার — শুধু আলাদা Negative বক্সে রাখুন।",
      hi: "ज़रूरी — केवल अलग Negative बॉक्स में रखें।",
    },
    bestParams: "CFG 4.5–6.0 · 28–32 steps · DPM++ 2M Karras · 832×1216 / 1216×704",
  },
  {
    id: "flux",
    name: "FLUX.1 (Dev / Schnell / Pro)",
    styleTag: "Natural Prose",
    summary: {
      en: "Describe the scene like a photographer speaking plain English sentences. Handles exact text inside quotes and complex hand poses naturally.",
      bn: "ফটোগ্রাফারের মতো সহজ ইংরেজি বাক্যে দৃশ্যটি বর্ণনা করুন। কোটেশনের ভেতরে (\"...\") লেখা টেক্সট ও হাতের পোজ FLUX দারুণ বোঝে।",
      hi: "फ़ोटोग्राफ़र की तरह सरल अंग्रेज़ी वाक्यों में दृश्य बताएँ। कोट्स (\"...\") में लिखा टेक्स्ट और हाथ के पोज़ FLUX बेहतर बनाता है।",
    },
    negativeRule: {
      en: "NO negative prompt needed (describe what IS there).",
      bn: "Negative লাগে না — শুধু কী থাকবে তাই লিখুন।",
      hi: "Negative नहीं चाहिए — केवल क्या दिखेगा वही लिखें।",
    },
    bestParams: "Guidance 1.0–3.5 · 20–28 steps (Dev) / 4 steps (Schnell)",
  },
  {
    id: "mj",
    name: "Midjourney v6 / v7",
    styleTag: "Concise + Flags",
    summary: {
      en: "Crisp poetic nouns + camera stock + end flags (--ar, --style raw, --s, --cref for character reference URL).",
      bn: "সংক্ষিপ্ত সুন্দর বিশেষ্য + ক্যামেরা লুক + শেষে ফ্ল্যাগ (--ar, --style raw, --s, আর ফেস লকের জন্য --cref)।",
      hi: "छोटे सटीक शब्द + कैमरा लुक + अंत में फ़्लैग (--ar, --style raw, --s, चेहरा लॉक के लिए --cref)।",
    },
    negativeRule: {
      en: "Use --no keyword (e.g., --no text, cartoon).",
      bn: "--no কি-ওয়ার্ড ব্যবহার করুন (যেমন: --no text, cartoon)।",
      hi: "--no कीवर्ड उपयोग करें (जैसे: --no text, cartoon)।",
    },
    bestParams: "--ar 16:9 --style raw --stylize 150",
  },
  {
    id: "imagen",
    name: "Google Imagen / Gemini Image",
    styleTag: "Clean Direction",
    summary: {
      en: "Clear plain-English art direction with subject, framing, lighting, mood, and exact quoted text. Avoid spammy quality tags.",
      bn: "সাবজেক্ট, ফ্রেমিং, লাইটিং ও মুডসহ পরিষ্কার ইংরেজি নির্দেশনা দিন। বাড়তি কোয়ালিটি ট্যাগ ('4k', 'masterpiece') লিখবেন না।",
      hi: "सब्जेक्ट, फ़्रेमिंग, लाइटिंग और मूड के साथ साफ़ अंग्रेज़ी निर्देश दें। फ़ालतू टैग ('4k', 'masterpiece') न लिखें।",
    },
    negativeRule: {
      en: "State positive framing ('clean empty sky', 'plain wall').",
      bn: "পজিটিভভাবে লিখুন ('clean empty sky', 'plain wall')।",
      hi: "पॉज़िटिव रूप से लिखें ('clean empty sky', 'plain wall')।",
    },
    bestParams: "Exact aspect ratio selector · Natural sentences",
  },
  {
    id: "video_ai",
    name: "Wan 2.1 / Kling / Veo / LTX",
    styleTag: "1 Move + 1 Action",
    summary: {
      en: "Stick to ONE camera movement + ONE continuous subject action + ONE subtle background motion. Add spoken/ambient cue for Veo.",
      bn: "একটি ক্যামেরা মুভ + একটি ধারাবাহিক অ্যাকশন + একটি হালকা ব্যাকগ্রাউন্ড মুভমেন্ট রাখুন। Veo-তে সাউন্ড কিউও যোগ করা যায়।",
      hi: "एक कैमरा मूव + एक लगातार एक्शन + एक हल्का बैकग्राउंड मूवमेंट रखें। Veo में ऑडियो क्यू भी जोड़ सकते हैं।",
    },
    negativeRule: {
      en: "Avoid flicker, morphing face, jump cut.",
      bn: "Negative: flicker, morphing face, jump cut।",
      hi: "Negative: flicker, morphing face, jump cut।",
    },
    bestParams: "4–5s · 24fps · Match start frame aspect ratio",
  },
  {
    id: "audio_ai",
    name: "Voicebox / ElevenLabs / Suno / Lyria",
    styleTag: "Tone + Pace + BPM",
    summary: {
      en: "Voice: tone, age, pace, [pause]. Music: genre, BPM, 2–3 instruments, mood. SFX: source, room distance, duration.",
      bn: "ভয়েস: টোন, বয়স, গতি, [pause]। মিউজিক: জেনরা, BPM, ২–৩টি যন্ত্র, মুড। SFX: উৎস, দূরত্ব, সময় (সেকেন্ড)।",
      hi: "वॉइस: टोन, उम्र, गति, [pause]। म्यूज़िक: जॉनर, BPM, 2–3 वाद्य, मूड। SFX: स्रोत, दूरी, समय (सेकंड)।",
    },
    negativeRule: {
      en: "Exclude clipping, hiss, robotic artifacts, hum.",
      bn: "বাদ দিন: clipping, hiss, robotic artifacts, hum।",
      hi: "हटाएँ: clipping, hiss, robotic artifacts, hum।",
    },
    bestParams: "44.1kHz WAV · Leave headroom (-14 dB BGM under voice)",
  },
];

const VID_NEG = "flicker, morphing face, warping limbs, jump cut, camera jitter, watermark, text";

export const EXTRA_BIBLE_TEMPLATES: PromptTemplateEntry[] = [
  // === FLUX / IMAGEN NATURAL LANGUAGE PHOTOREAL (10) ===
  {
    id: "flux-01",
    category: "image",
    title: { en: "[FLUX] Candid Street Documentary", bn: "[FLUX] ক্যান্ডিড স্ট্রিট ডকুমেন্টারি", hi: "[FLUX] कैंडिड स्ट्रीट डॉक्यूमेंट्री" },
    tip: { en: "Natural prose — no negative prompt needed.", bn: "সাধারণ বাক্য — Negative লাগে না।", hi: "सरल वाक्य — Negative नहीं चाहिए।" },
    positive: "A candid 35mm documentary photograph of a young Indian man pausing on a crowded wet Kolkata tram track at dusk, wearing a damp charcoal shirt. Warm yellow headlights reflect off the slick asphalt while passersby blur gently behind him.",
    params: "FLUX.1 Dev · Guidance 2.5 · 24 steps",
  },
  {
    id: "flux-02",
    category: "image",
    title: { en: "[FLUX] Editorial Fashion Portrait", bn: "[FLUX] এডিটোরিয়াল ফ্যাশন পোর্ট্রেট", hi: "[FLUX] एडिटोरियल फ़ैशन पोर्ट्रेट" },
    tip: { en: "Focus on fabric drape & key light.", bn: "কাপড়ের ভাঁজ ও আলোর দিক লিখুন।", hi: "कपड़े की बनावट और लाइटिंग लिखें।" },
    positive: "An editorial magazine portrait of a 25-year-old Bengali woman wearing a handloom ivory saree with a thin crimson border and a small centered red bindi. Soft window daylight sculpts her cheekbones against a textured concrete wall, shot on medium-format film.",
    params: "FLUX.1 Dev · 832×1216 · Guidance 2.5",
  },
  {
    id: "flux-03",
    category: "image",
    title: { en: "[FLUX] Exact Typography Poster", bn: "[FLUX] সঠিক টেক্সটসহ সিনেমা পোস্টার", hi: "[FLUX] सटीक टेक्स्ट वाला फ़िल्म पोस्टर" },
    tip: { en: "Put exact title inside quotes.", bn: "সঠিক টাইটেল কোটেশনের ভেতরে রাখুন।", hi: "सटीक टाइटल कोट्स में लिखें।" },
    positive: "A minimalist theatrical film poster featuring a solitary woman standing at a glowing high-rise window overlooking a rainy blue skyline. At the top in clean serif ivory letters is the title \"A KOLKATA NIGHT\", balanced with dark negative space below.",
    params: "FLUX / Imagen · 832×1216",
  },
  {
    id: "flux-04",
    category: "image",
    title: { en: "[FLUX] Luxury Product Commercial", bn: "[FLUX] প্রিমিয়াম প্রোডাক্ট বিজ্ঞাপন শট", hi: "[FLUX] प्रीमियम प्रोडक्ट विज्ञापन शॉट" },
    tip: { en: "Great for brand ads & thumbnails.", bn: "ব্র্যান্ড অ্যাড ও থাম্বনেইলের জন্য দারুণ।", hi: "ब्रांड ऐड व थंबनेल के लिए बढ़िया।" },
    positive: "A crisp commercial product photograph of a frosted amber glass perfume bottle resting on dark wet basalt stone, tiny water droplets glistening across the glass. A warm diagonal beam of sunlight cuts through faint studio mist behind it.",
    params: "FLUX / Imagen · 1024×1024",
  },
  {
    id: "flux-05",
    category: "image",
    title: { en: "[FLUX] Cozy Indian Café Morning", bn: "[FLUX] সকালের আরামদায়ক ক্যাফে শট", hi: "[FLUX] सुबह का आरामदायक कैफ़े शॉट" },
    tip: { en: "Natural morning sunlight mood.", bn: "সকালের নরম রোদের পরিবেশ।", hi: "सुबह की नरम धूप का माहौल।" },
    positive: "A quiet morning photograph inside an airy café with cane chairs and wooden tables. Steam curls upward from a clay cup of masala chai beside an open leather notebook while angled golden sunlight dusts the tabletop.",
    params: "FLUX.1 · 1216×704",
  },
  {
    id: "flux-06",
    category: "image",
    title: { en: "[FLUX] High-Contrast Noir Alley", bn: "[FLUX] হাই-কনট্রাস্ট নয়ার গলি", hi: "[FLUX] हाई-कंट्रास्ट नॉयर गली" },
    tip: { en: "Thriller / mystery tone.", bn: "থ্রিলার বা রহস্যময় দৃশ্যের জন্য।", hi: "थ्रिलर या रहस्यमयी सीन के लिए।" },
    positive: "A moody neo-noir photograph of a solitary figure in a long coat standing under a single flickering sodium streetlight in a narrow misty alley. Deep shadows swallow the doorways while wet cobblestones catch faint orange glare.",
    params: "FLUX.1 · 1216×704",
  },
  {
    id: "flux-07",
    category: "image",
    title: { en: "[FLUX] Authentic Food Close-Up", bn: "[FLUX] বাস্তবিক ফুড ফটোগ্রাফি", hi: "[FLUX] असली फ़ूड फ़ोटोग्राफ़ी" },
    tip: { en: "Overhead 45° angle works best.", bn: "৪৫° অ্যাঙ্গেল খাবারের ছবিতে সেরা।", hi: "45° एंगल खाने की तस्वीर में बेस्ट है।" },
    positive: "A 45-degree editorial food photograph of steaming Bengali fish curry served in a handmade matte ceramic bowl beside fluffy white rice and a sliced lime on dark linen cloth. Soft natural side light highlights the glossy spiced gravy.",
    params: "FLUX / Imagen · 1024×1024",
  },
  {
    id: "flux-08",
    category: "image",
    title: { en: "[FLUX] Rainy Car Window Interior", bn: "[FLUX] বৃষ্টির গাড়ির জানালার ভেতরের শট", hi: "[FLUX] बारिश की कार खिड़की के अंदर का शॉट" },
    tip: { en: "Travel / breakup montage shot.", bn: "ভ্রমণ বা বিরহের মন্টাজ শট।", hi: "यात्रा या भावुक मॉन्टाज शॉट।" },
    positive: "An intimate photograph taken from the passenger seat inside a car at night during heavy rain. Blurred red brake lights and neon signs smear across the wet glass while the driver's profile rests quietly in soft dashboard glow.",
    params: "FLUX.1 · 1216×704",
  },
  {
    id: "flux-09",
    category: "image",
    title: { en: "[IMAGEN] Clean YouTube Thumbnail Face", bn: "[IMAGEN] ইউটিউব থাম্বনেইল ফেস শট", hi: "[IMAGEN] यूट्यूब थंबनेल फ़ेस शॉट" },
    tip: { en: "Leave right half empty for text.", bn: "ডান পাশে টেক্সটের জন্য ফাঁকা জায়গা রাখুন।", hi: "दाएँ हिस्से को टेक्स्ट के लिए खाली रखें।" },
    positive: "A sharp studio portrait placed on the left third of the frame showing a surprised young man looking slightly toward the camera with crisp rim lighting. The entire right side fades smoothly into clean dark teal background space for headline graphics.",
    params: "Imagen / FLUX · 16:9",
  },
  {
    id: "flux-10",
    category: "image",
    title: { en: "[FLUX] Double Exposure Memory Art", bn: "[FLUX] ডাবল এক্সপোজার মেমোরি আর্ট", hi: "[FLUX] डबल एक्सपोज़र मेमोरी आर्ट" },
    tip: { en: "Poetic flashbacks & posters.", bn: "ফ্ল্যাশব্যাক বা কবিতাময় পোস্টারে।", hi: "फ़्लैशबैक या पोस्टर के लिए।" },
    positive: "An artistic double-exposure photograph blending the quiet side silhouette of a woman with glowing night lights of a bridge and monsoon clouds inside her profile against a pale mist background.",
    params: "FLUX / Midjourney · 832×1216",
  },

  // === MIDJOURNEY & STYLIZED (6) ===
  {
    id: "mj-01",
    category: "image",
    title: { en: "[MJ] Cinematic 35mm Film Still", bn: "[MJ] সিনেম্যাটিক ৩৫মিমি ফিল্ম স্টিল", hi: "[MJ] सिनेमैटिक 35mm फ़िल्म स्टिल" },
    tip: { en: "Drop flags if using Draw Things.", bn: "Draw Things-এ শেষে থাকা --ar ফ্ল্যাগ বাদ দিন।", hi: "Draw Things में अंत के --ar फ़्लैग हटाएँ।" },
    positive: "intimate 35mm film still, [CHARACTER] sitting by monsoon window at dusk, tungsten lamp glow, Kodak Vision3 500T grain, natural skin texture --ar 16:9 --style raw --stylize 120",
    negative: "--no cartoon, text, watermark",
    params: "Midjourney v6/v7",
  },
  {
    id: "mj-02",
    category: "image",
    title: { en: "[MJ] 3D Animated Feature Style", bn: "[MJ] ৩ডি অ্যানিমেটেড মুভি স্টাইল", hi: "[MJ] 3D एनिमेटेड मूवी स्टाइल" },
    tip: { en: "Great for kids/family animation.", bn: "শিশু বা ফ্যামিলি অ্যানিমেশনের জন্য।", hi: "बच्चों व फ़ैमिली एनिमेशन के लिए।" },
    positive: "charming 3D animated feature film still, expressive young character holding a glowing paper lantern in a cobbled village lane, soft subsurface lighting, warm magical bokeh --ar 16:9 --stylize 200",
    negative: "--no photoreal, text, blurry",
    params: "Midjourney / SDXL 3D",
  },
  {
    id: "mj-03",
    category: "image",
    title: { en: "[MJ] Painterly Studio Anime Sky", bn: "[MJ] পেইন্টার্লি অ্যানিমে আকাশ ও প্রকৃতি", hi: "[MJ] पेंटरली एनिमे आसमान और प्रकृति" },
    tip: { en: "Nostalgic storybook worlds.", bn: "নস্টালজিক স্টোরিবুক দুনিয়ার জন্য।", hi: "नॉस्टैल्जिक स्टोरीबुक दुनिया के लिए।" },
    positive: "hand-painted anime background art, sunlit rooftop overlooking coastal town, towering fluffy summer clouds, soft gouache brushwork, warm nostalgic breeze --ar 16:9",
    negative: "--no 3d, photoreal, text",
    params: "Midjourney / Niji / SDXL",
  },
  {
    id: "mj-04",
    category: "image",
    title: { en: "[MJ] Cyberpunk Neon Noir", bn: "[MJ] সাইবারপাঙ্ক নিয়ন নয়ার", hi: "[MJ] साइबरपंक नियॉन नॉयर" },
    tip: { en: "Sci-fi rain reflections.", bn: "সায়েন্স-ফিকশন নিয়ন বৃষ্টির দৃশ্য।", hi: "साइ-फ़ाई नियॉन बारिश दृश्य।" },
    positive: "cyberpunk rain-soaked alleyway at midnight, glowing magenta and cyan reflections on puddles, lone figure under transparent umbrella, dense steam vents, anamorphic lens --ar 16:9 --style raw",
    negative: "--no text, logo, blurry",
    params: "Midjourney / FLUX",
  },
  {
    id: "mj-05",
    category: "image",
    title: { en: "[MJ] Charcoal Concept Sketch", bn: "[MJ] চারকোল কনসেপ্ট স্কেচ", hi: "[MJ] चारकोल कॉन्सेप्ट स्केच" },
    tip: { en: "Quick director storyboard boards.", bn: "ডিরেক্টরের রাফ স্টোরিবোর্ড বোর্ডের জন্য।", hi: "डायरेक्टर के रफ़ स्टोरीबोर्ड के लिए।" },
    positive: "expressive charcoal storyboard sketch on textured cream paper, dramatic lighting contrast, loose gestural shading depicting [SCENE ACTION] --ar 16:9",
    negative: "--no color, text, watermark",
    params: "Midjourney / SDXL",
  },
  {
    id: "mj-06",
    category: "image",
    title: { en: "[MJ] Vintage 1970s Polaroid", bn: "[MJ] ভিন্টেজ ১৯৭০-এর পোলারয়েড", hi: "[MJ] विंटेज 1970 का पोलरॉइड" },
    tip: { en: "Flashback memory frames.", bn: "পুরোনো স্মৃতির ফ্ল্যাশব্যাক ফ্রেম।", hi: "पुरानी यादों के फ़्लैशबैक फ़्रेम।" },
    positive: "authentic 1970s candid Polaroid photograph of [FAMILY / COUPLE] laughing on sunlit veranda, warm faded tones, subtle flash falloff, soft vintage grain --ar 4:5 --style raw",
    negative: "--no modern smartphone, text",
    params: "Midjourney / FLUX",
  },

  // === ADVANCED VIDEO (6) ===
  {
    id: "vid-11",
    category: "video",
    title: { en: "[VIDEO] Smooth Orbit Around Hero", bn: "[VIDEO] চরিত্রের চারপাশে স্মুথ অরবিট", hi: "[VIDEO] किरदार के चारों ओर स्मूथ ऑर्बिट" },
    tip: { en: "Dramatic realization shot.", bn: "বড় উপলব্ধি বা হিরো মুহূর্তের জন্য।", hi: "हीरो या बड़े पल के लिए।" },
    positive: "Slow 90-degree arc orbit camera moving smoothly around [CHARACTER NAME] standing motionless in center, wind gently lifting scarf, stable background lighting",
    negative: VID_NEG,
    params: "Wan / Kling / Veo · 5s",
  },
  {
    id: "vid-12",
    category: "video",
    title: { en: "[VIDEO] Slow-Motion Rain & Hair", bn: "[VIDEO] স্লো-মোশন বৃষ্টি ও চুলের মুভমেন্ট", hi: "[VIDEO] स्लो-मोशन बारिश और बाल" },
    tip: { en: "Keep motion gentle for realism.", bn: "বাস্তবসম্মত রাখতে মুভমেন্ট ধীর রাখুন।", hi: "असली लुक के लिए गति धीमी रखें।" },
    positive: "Subtle slow-motion close-up, soft raindrops falling around [CHARACTER NAME], hair swaying gently in cool breeze, glistening streetlights blurred behind",
    negative: VID_NEG,
    params: "Kling / Veo · 5s",
  },
  {
    id: "vid-13",
    category: "video",
    title: { en: "[VIDEO] Dusk-to-Night Timelapse", bn: "[VIDEO] সন্ধ্যা থেকে রাতের টাইমল্যাপস", hi: "[VIDEO] शाम से रात का टाइमलेप्स" },
    tip: { en: "Shows passage of hours cleanly.", bn: "সময় পেরিয়ে যাওয়া বোঝাতে।", hi: "समय बीतना दिखाने के लिए।" },
    positive: "Locked-off wide cityscape timelapse transitioning smoothly from deep orange sunset to indigo night as apartment windows and traffic trails gradually illuminate",
    negative: VID_NEG,
    params: "Veo / Wan · 5s",
  },
  {
    id: "vid-14",
    category: "video",
    title: { en: "[VIDEO] FPV Seamless Hallway Glide", bn: "[VIDEO] FPV স্মুথ হলওয়ে গ্লাইড", hi: "[VIDEO] FPV स्मूथ हॉलवे ग्लाइड" },
    tip: { en: "Strong suspense opener.", bn: "সাসপেন্স শুরুর দারুণ শট।", hi: "सस्पेंस शुरुआत का शानदार शॉट।" },
    positive: "Steady low-altitude forward glide down dimly lit empty hotel corridor toward half-open glowing doorway, subtle dust floating in warm spill light",
    negative: VID_NEG,
    params: "Kling / Veo · 5s",
  },
  {
    id: "vid-15",
    category: "video",
    title: { en: "[VIDEO] Natural Lip-Sync Close-Up", bn: "[VIDEO] স্বাভাবিক লিপ-সিঙ্ক ক্লোজ-আপ", hi: "[VIDEO] स्वाभाविक लिप-सिंक क्लोज़-अप" },
    tip: { en: "Minimal head shake keeps sync crisp.", bn: "মাথা কম নড়লে লিপ-সিঙ্ক নিখুঁত থাকে।", hi: "सिर कम हिलने से लिप-सिंक सटीक रहता है।" },
    positive: "Static eye-level close-up, [CHARACTER NAME] speaks calmly directly toward camera with natural subtle blinking and soft jaw articulation, locked-off background",
    negative: `${VID_NEG}, exaggerated mouth, head warp`,
    params: "Veo / Kling / HeyGen · 4–5s",
  },
  {
    id: "vid-16",
    category: "video",
    title: { en: "[VIDEO] Whip-Pan Scene Bridge", bn: "[VIDEO] হুইপ-প্যান ট্রানজিশন", hi: "[VIDEO] व्हिप-पैन ट्रांज़िशन" },
    tip: { en: "Fast cut connector in edits.", bn: "দুই সিন দ্রুত জোড়ার জন্য।", hi: "दो सीन तेज़ी से जोड़ने के लिए।" },
    positive: "Crisp medium shot starting still on [SUBJECT A] then executing a fast smooth whip-pan right with natural horizontal motion blur into dark doorway",
    negative: "flicker, warping face, watermark",
    params: "3s · 24fps",
  },

  // === AUDIO EXTRA (4) ===
  {
    id: "aud-09",
    category: "audio",
    title: { en: "[MUSIC] Soft Flute & Tanpura Bed", bn: "[MUSIC] নরম বাঁশি ও তানপুরা ব্যাকগ্রাউন্ড", hi: "[MUSIC] कोमल बाँसुरी व तानपुरा बैकग्राउंड" },
    tip: { en: "Authentic Indian emotional score.", bn: "ভারতীয় আবেগঘন দৃশ্যের জন্য।", hi: "भारतीय भावुक सीन के लिए।" },
    positive: "Serene Indian classical underscore, 68 BPM, airy bansuri flute over gentle warm tanpura drone, intimate acoustic reverb, spacious mix under narration",
    negative: "heavy drums, vocals, clipping, synth pop",
  },
  {
    id: "aud-10",
    category: "audio",
    title: { en: "[VOICE] Crisp Ad / Promo Narrator", bn: "[VOICE] স্পষ্ট বিজ্ঞাপন / প্রোমো ভয়েসওভার", hi: "[VOICE] साफ़ विज्ञापन / प्रोमो वॉइसओवर" },
    tip: { en: "Energetic yet trustworthy.", bn: "আত্মবিশ্বাসী ও পরিষ্কার ডেলিভারি।", hi: "आत्मविश्वासी व स्पष्ट डिलीवरी।" },
    positive: "Confident warm neutral voice, crisp broadcast articulation, upbeat measured pace, brief smiling inflection on brand line [pause], dry studio condenser mic",
    negative: "hiss, echo, shout, robotic tone, clipping",
  },
  {
    id: "aud-11",
    category: "audio",
    title: { en: "[SFX] Wooden Door Knock & Creak", bn: "[SFX] কাঠের দরজায় টোকা ও ক্যাঁচক্যাঁচ শব্দ", hi: "[SFX] लकड़ी के दरवाज़े पर दस्तक और चरमराहट" },
    tip: { en: "Classic horror/drama entrance cue.", bn: "ড্রামা বা হরর এন্ট্রিতে।", hi: "ड्रामा या हॉरर एंट्री के लिए।" },
    positive: "Three slow firm knocks on solid wooden apartment door followed by a subtle latch click and faint hinge creak, realistic indoor hallway acoustics, 6s",
    negative: "slam distortion, crowd noise, hiss, music",
  },
  {
    id: "aud-12",
    category: "audio",
    title: { en: "[SFX] Distant Café Murmur", bn: "[SFX] দূরের ক্যাফের হালকা কোলাহল", hi: "[SFX] दूर कैफ़े की हल्की चहल-पहल" },
    tip: { en: "Keep low so dialogue stays sharp.", bn: "ডায়লগ পরিষ্কার রাখতে ভলিউম কম রাখুন।", hi: "संवाद साफ़ रखने के लिए वॉल्यूम कम रखें।" },
    positive: "Soft unintelligible café ambience, gentle porcelain cup clinks, faint muted chatter in warm cozy room, loopable 20s stereo bed",
    negative: "distinct words, loud laughter, clipping, wind",
  },
];
