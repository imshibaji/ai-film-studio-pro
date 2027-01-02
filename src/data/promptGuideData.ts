export type GuideLang = "en" | "bn" | "hi";
export type PromptCategory = "image" | "video" | "audio" | "text";

export interface PromptGuideRule {
  title: Record<GuideLang, string>;
  body: Record<GuideLang, string>;
  example?: string;
}

export interface PromptTemplateEntry {
  id: string;
  category: PromptCategory;
  title: Record<GuideLang, string>;
  tip: Record<GuideLang, string>;
  positive: string;
  negative?: string;
  params?: string;
}

export const GUIDE_UI: Record<
  GuideLang,
  {
    pageTitle: string;
    pageSubtitle: string;
    rulesHeading: string;
    searchPlaceholder: string;
    all: string;
    image: string;
    video: string;
    audio: string;
    text: string;
    copyPos: string;
    copyNeg: string;
    copied: string;
    posLabel: string;
    negLabel: string;
    customHint: string;
  }
> = {
  en: {
    pageTitle: "How to Write Prompts (A–Z Guide)",
    pageSubtitle: "70 ready-to-copy templates (SDXL, FLUX, MJ, Imagen, Video, Audio, Text) & consistency rules for Image, Video, Audio, and Text generation.",
    rulesHeading: "Core Rules: Structure, Custom Data & Consistency",
    searchPlaceholder: "Search templates (e.g., portrait, bindi, dolly, voiceover, comic)...",
    all: "All",
    image: "Image",
    video: "Video",
    audio: "Audio",
    text: "Text / Books",
    copyPos: "Copy Positive",
    copyNeg: "Copy Negative",
    copied: "Copied!",
    posLabel: "POSITIVE (Paste in main prompt)",
    negLabel: "NEGATIVE (Paste ONLY in negative field)",
    customHint: "Replace [BRACKETED] slots with your own character, outfit, place, or prop.",
  },
  bn: {
    pageTitle: "How to Write Prompts (A–Z প্রম্পট গাইড)",
    pageSubtitle: "ইমেজ, ভিডিও, অডিও ও টেক্সট জেনারেশনের জন্য ৭০টি কপি-রেডি টেমপ্লেট (SDXL, FLUX, MJ, Imagen, Video, Audio, Text) ও কনসিস্টেন্সি নিয়ম।",
    rulesHeading: "মূল নিয়ম: কোথায় নিজের ডেটা বসাবেন ও কীভাবে কনসিস্টেন্সি রাখবেন",
    searchPlaceholder: "টেমপ্লেট খুঁজুন (যেমন: portrait, bindi, dolly, voiceover, comic)...",
    all: "সব",
    image: "ইমেজ",
    video: "ভিডিও",
    audio: "অডিও",
    text: "টেক্সট / বুক",
    copyPos: "Positive কপি",
    copyNeg: "Negative কপি",
    copied: "কপি হয়েছে!",
    posLabel: "POSITIVE (মেইন প্রম্পট ফিল্ডে দিন)",
    negLabel: "NEGATIVE (শুধু নেগেটিভ ফিল্ডে দিন — মেশাবেন না)",
    customHint: "[BRACKET] দেওয়া অংশগুলোতে আপনার নিজের ক্যারেক্টার, পোশাক, জায়গা বা প্রপের নাম বসান।",
  },
  hi: {
    pageTitle: "How to Write Prompts (A–Z प्रॉम्प्ट गाइड)",
    pageSubtitle: "इमेज, वीडियो, ऑडियो और टेक्स्ट जनरेशन के लिए 70 कॉपी-रेडी टेम्पलेट (SDXL, FLUX, MJ, Imagen, Video, Audio, Text) और कंसिस्टेंसी नियम।",
    rulesHeading: "मुख्य नियम: अपना डेटा कहाँ लिखें और कंसिस्टेंसी कैसे रखें",
    searchPlaceholder: "टेम्पलेट खोजें (जैसे: portrait, bindi, dolly, voiceover, comic)...",
    all: "सभी",
    image: "इमेज",
    video: "वीडियो",
    audio: "ऑडियो",
    text: "टेक्स्ट / बुक",
    copyPos: "Positive कॉपी",
    copyNeg: "Negative कॉपी",
    copied: "कॉपी हो गया!",
    posLabel: "POSITIVE (मुख्य प्रॉम्प्ट में डालें)",
    negLabel: "NEGATIVE (केवल नेगेटिव बॉक्स में डालें)",
    customHint: "[BRACKET] वाली जगहों पर अपना कैरेक्टर, कपड़े, लोकेशन या प्रॉप लिखें।",
  },
};

export const CORE_RULES: PromptGuideRule[] = [
  {
    title: {
      en: "1. Universal 4-Slot Formula (Keep it 2–3 Lines)",
      bn: "১. সহজ ৪-স্লট ফর্মুলা (সর্বোচ্চ ২–৩ লাইন)",
      hi: "1. आसान 4-स्लॉट फ़ॉर्मूला (अधिकतम 2–3 लाइन)",
    },
    body: {
      en: "Short semantic keywords beat long paragraphs. Always write: [SHOT TYPE] + [YOUR CHARACTER / OUTFIT / ACTION] + [YOUR PLACE & PROP] + [LIGHT & LENS]. Skip filler words like 'masterpiece' or '4k'.",
      bn: "বড় প্যারাগ্রাফের চেয়ে ছোট সিম্যান্টিক কি-ওয়ার্ড অনেক ভালো কাজ করে। ক্রম: [শট টাইপ] + [আপনার ক্যারেক্টার/পোশাক/অ্যাকশন] + [আপনার জায়গা ও প্রপ] + [লাইটিং ও লেন্স]। 'masterpiece', '4k'-এর মতো ফালতু শব্দ বাদ দিন।",
      hi: "लंबे पैराग्राफ़ से छोटे सटीक कीवर्ड बेहतर होते हैं। क्रम: [शॉट टाइप] + [आपका कैरेक्टर/पोशाक/एक्शन] + [स्थान और प्रॉप] + [लाइटिंग और लेंस]। 'masterpiece', '4k' जैसे शब्द हटा दें।",
    },
    example: "[Close-up shot], [24yo Bengali woman, red cotton saree, centered small red bindi, calm expression], [modern balcony at night, brass diya], [warm rim light, 85mm lens]",
  },
  {
    title: {
      en: "2. Never Mix Positive & Negative Prompts",
      bn: "২. Positive আর Negative কখনো একসাথে মেশাবেন না",
      hi: "2. Positive और Negative को कभी न मिलाएँ",
    },
    body: {
      en: "Writing 'Negative: blurry, extra leg' inside the main prompt forces SDXL/Draw Things to DRAW those errors. Put what you WANT in Positive, and exclusions ONLY in Negative.",
      bn: "মেইন প্রম্পটে 'Negative: blurry, extra leg' বা 'no extra leg' লিখলে মডেল ওটাই এঁকে ফেলে! আপনি যা চান তা Positive-এ লিখুন, আর যা বাদ দিতে চান তা শুধু আলাদা Negative বক্সে দিন।",
      hi: "मुख्य प्रॉम्प्ट में 'Negative: blurry, extra leg' लिखने से मॉडल वही ग़लती बना देता है। जो चाहिए वह Positive में और जो हटाना है वह केवल Negative बॉक्स में लिखें।",
    },
  },
  {
    title: {
      en: "3. Face, Bindi & Outfit Consistency (Prev → Curr → Next)",
      bn: "৩. ফেস, বিন্দি ও পোশাক কনসিস্টেন্সি (Prev → Curr → Next)",
      hi: "3. चेहरा, बिंदी और पोशाक कंसिस्टेंसी (Prev → Curr → Next)",
    },
    body: {
      en: "Generate ONE single photoreal close-up portrait first (never a 3-view cartoon sheet). Lock that portrait in IP-Adapter Plus Face XL (weight 0.65–0.80), keep the exact same clothing/bindi keywords in every shot, and use img2img strength 0.32–0.42 when keeping pose.",
      bn: "শুরুতে ৩-ভিউ শিটের বদলে একটি সিঙ্গেল ফোটোরিয়েল ক্লোজ-আপ পোর্ট্রেট বানান। সেটি IP-Adapter Plus Face XL-এ (0.65–0.80) লক করুন, প্রতি শটে একই পোশাক ও বিন্দির কি-ওয়ার্ড রাখুন, আর img2img strength 0.32–0.42 রাখুন।",
      hi: "पहले 3-व्यू शीट नहीं बल्कि एक सिंगल फ़ोटोरियल क्लोज़-अप पोर्ट्रेट बनाएँ। उसे IP-Adapter Plus Face XL (0.65–0.80) में लॉक करें, हर शॉट में वही कपड़े/बिंदी कीवर्ड रखें और img2img strength 0.32–0.42 रखें।",
    },
  },
  {
    title: {
      en: "4. Draw Things SDXL Sweet Spot (Juggernaut XL)",
      bn: "৪. Draw Things SDXL বেস্ট সেটিংস (Juggernaut XL)",
      hi: "4. Draw Things SDXL बेस्ट सेटिंग्स (Juggernaut XL)",
    },
    body: {
      en: "Use native SDXL sizes: 832×1216 (portrait), 1216×704 (wide 16:9), or 1024×1024 (square). Keep CFG 4.5–6.0, Steps 28–32, Sampler DPM++ 2M Karras, and max 1–2 LoRAs active.",
      bn: "সঠিক SDXL সাইজ ব্যবহার করুন: 832×1216 (পোর্ট্রেট), 1216×704 (16:9), বা 1024×1024 (স্কোয়ার)। CFG 4.5–6.0, Steps 28–32, Sampler DPM++ 2M Karras এবং একসাথে সর্বোচ্চ ১–২টি LoRA চালু রাখুন।",
      hi: "सही SDXL साइज़ रखें: 832×1216 (पोर्ट्रेट), 1216×704 (16:9), या 1024×1024 (स्क्वायर)। CFG 4.5–6.0, Steps 28–32, Sampler DPM++ 2M Karras और 1–2 LoRA ही रखें।",
    },
  },
];

const IMG_NEG = "cartoon, anime, illustration, painting, comic, 3d render, cgi, plastic skin, blurry face, deformed hands, extra fingers, extra leg, watermark, text";
const VID_NEG = "flicker, morphing face, warping limbs, jump cut, camera jitter, watermark, text";

export const PROMPT_TEMPLATES: PromptTemplateEntry[] = [
  // === IMAGE (18) ===
  {
    id: "img-01",
    category: "image",
    title: { en: "Photoreal Base Portrait (Face Lock)", bn: "ফোটোরিয়েল বেস পোর্ট্রেট (ফেস লক)", hi: "फ़ोटोरियल बेस पोर्ट्रेट (फ़ेस लॉक)" },
    tip: { en: "Use first to lock exact identity.", bn: "প্রথমে এই ছবিটি বানিয়ে ফেস লক করুন।", hi: "चेहरा लॉक करने के लिए पहले यह बनाएँ।" },
    positive: "RAW candid studio portrait photograph, [24yo Bengali woman], single person head-and-shoulders, facing camera, natural skin pores, sharp eyes, calm expression, [single small red bindi centered between eyebrows], clean gray backdrop, soft key light, 85mm lens",
    negative: IMG_NEG,
    params: "832×1216 · CFG 5.0 · 30 steps",
  },
  {
    id: "img-02",
    category: "image",
    title: { en: "Full-Body Outfit Reference", bn: "ফুল-বডি আউটফিট রেফারেন্স", hi: "फ़ुल-बॉडी आउटफ़िट रेफ़रेंस" },
    tip: { en: "Pair with base portrait in IP-Adapter Face.", bn: "বেস পোর্ট্রেট IP-Adapter-এ দিয়ে বানান।", hi: "IP-Adapter में बेस पोर्ट्रेट लगाकर बनाएँ।" },
    positive: "RAW full-body studio photograph, [CHARACTER NAME] standing naturally on two legs, exact face match, wearing [OUTFIT & COLOR], [FOOTWEAR], head-to-toe framing, neutral matte gray backdrop, soft even light, 50mm lens",
    negative: `${IMG_NEG}, cropped feet, three legs`,
    params: "832×1216 · CFG 5.0 · IP-Adapter 0.70",
  },
  {
    id: "img-03",
    category: "image",
    title: { en: "Centered Bindi & Jewelry Close-Up", bn: "বিন্দি ও গহনা ক্লোজ-আপ লক", hi: "बिंदी व गहना क्लोज़-अप लॉक" },
    tip: { en: "Fixes drifting bindi or mismatched earrings.", bn: "বিন্দি সরে যাওয়া বা গহনা বদলে যাওয়া আটকায়।", hi: "बिंदी हिलने या गहने बदलने से रोकता है।" },
    positive: "Cinematic close-up photograph, [CHARACTER NAME], single small round red bindi centered strictly between eyebrows on forehead, [GOLD JHUMKA EARRINGS, SINDOOR], natural skin texture, warm window key light, shallow DOF, 85mm lens",
    negative: `${IMG_NEG}, misplaced bindi, multiple bindis, off-center forehead mark`,
    params: "1216×704 · CFG 5.0 · Strength 0.38",
  },
  {
    id: "img-04",
    category: "image",
    title: { en: "3/4 Side Profile Portrait", bn: "৩/৪ সাইড প্রোফাইল পোর্ট্রেট", hi: "3/4 साइड प्रोफ़ाइल पोर्ट्रेट" },
    tip: { en: "Builds side angle consistency.", bn: "পাশের দিক থেকে মুখ ঠিক রাখতে।", hi: "साइड एंगल कंसिस्टेंसी के लिए।" },
    positive: "RAW candid photograph, [CHARACTER NAME] three-quarter angle profile, looking slightly off-camera, [EXPRESSION], [OUTFIT COLLAR], natural hair strands, soft directional light, dark blurred interior bg, 85mm lens",
    negative: IMG_NEG,
    params: "832×1216 · CFG 5.0",
  },
  {
    id: "img-05",
    category: "image",
    title: { en: "Emotional Tearful Dialogue Shot", bn: "আবেগঘন / কান্নাভেজা ডায়লগ শট", hi: "भावुक / अश्रुपूरित संवाद शॉट" },
    tip: { en: "Ideal for dramatic close-ups.", bn: "ড্রামাটিক ক্লোজ-আপ দৃশ্যের জন্য।", hi: "ड्रामैटिक क्लोज़-अप सीन के लिए।" },
    positive: "Cinematic close-up film still, [CHARACTER NAME], glistening eyes holding back tears, parted lips, [OUTFIT], moody blue night rim light with warm lamp side fill, 50mm anamorphic lens",
    negative: IMG_NEG,
    params: "1216×704 · CFG 5.2",
  },
  {
    id: "img-06",
    category: "image",
    title: { en: "Over-the-Shoulder Conversation", bn: "ওভার-দ্য-শোল্ডার কথোপকথন", hi: "ओवर-द-शोल्डर बातचीत" },
    tip: { en: "Standard film dialogue framing.", bn: "দুজন মানুষের সংলাপ শটের স্ট্যান্ডার্ড ফ্রেম।", hi: "दो किरदारों के संवाद के लिए स्टैंडर्ड फ्रेम।" },
    positive: "Over-the-shoulder medium film still, blurred foreground shoulder of [CHAR A], sharp focus on [CHAR B] speaking with [EXPRESSION], [ROOM SETTING], motivated practical lamp light, 50mm lens",
    negative: IMG_NEG,
    params: "1216×704 · CFG 5.0",
  },
  {
    id: "img-07",
    category: "image",
    title: { en: "Two-Shot Dramatic Confrontation", bn: "দুই চরিত্রের নাটকীয় টু-শট", hi: "दो किरदारों का नाटकीय टू-शॉट" },
    tip: { en: "Keep outfits distinct in color.", bn: "দুজন চরিত্রের পোশাকের রং আলাদা লিখুন।", hi: "दोनों किरदारों के कपड़ों का रंग अलग लिखें।" },
    positive: "Medium two-shot film still, [CHAR A in dark blazer] on left facing [CHAR B in cream saree] on right, tense posture, eye contact, [LOCATION], warm-cool contrast lighting, 35mm lens",
    negative: `${IMG_NEG}, merged bodies, duplicate face`,
    params: "1216×704 · CFG 5.2",
  },
  {
    id: "img-08",
    category: "image",
    title: { en: "Empty Luxury Apartment Plate", bn: "মানুষ ছাড়া আধুনিক ফ্ল্যাট প্লেট", hi: "बिना लोगों का आधुनिक फ़्लैट प्लेट" },
    tip: { en: "Lock room layout before adding characters.", bn: "ক্যারেক্টার বসানোর আগে ফাঁকা ঘর বানিয়ে নিন।", hi: "कैरेक्टर डालने से पहले खाली कमरा बनाएँ।" },
    positive: "Wide establishing architectural photograph, empty modern high-rise living room at night, floor-to-ceiling glass window, city skyline bokeh, warm floor lamp, wooden floor, straight horizon, 24mm lens",
    negative: "people, person, human, crowd, cartoon, distorted perspective, watermark, text",
    params: "1216×704 · CFG 5.5",
  },
  {
    id: "img-09",
    category: "image",
    title: { en: "Heritage Kolkata Night Street", bn: "কলকাতার ঐতিহ্যবাহী রাতের রাস্তা", hi: "कोलकाता की ऐतिहासिक रात की सड़क" },
    tip: { en: "Wet asphalt boosts reflections.", bn: "ভেজা রাস্তায় আলোর প্রতিফলন সুন্দর হয়।", hi: "भीगी सड़क पर लाइट रिफ़्लेक्शन शानदार दिखता है।" },
    positive: "Wide establishing night photograph, empty old Kolkata colonial street after rain, yellow street lamps reflecting on wet cobblestones, weathered veranda balconies, light mist, 24mm anamorphic lens",
    negative: "people, crowd, modern billboards, text, cartoon, blurry, watermark",
    params: "1216×704 · CFG 5.5",
  },
  {
    id: "img-10",
    category: "image",
    title: { en: "Corporate Night Office Interior", bn: "রাতের কর্পোরেট অফিস ইন্টেরিয়র", hi: "रात का कॉर्पोरेट ऑफ़िस इंटीरियर" },
    tip: { en: "Great for Bangalore/tech scenes.", bn: "বেঙ্গালুরু বা আইটি অফিস সিনের জন্য।", hi: "बेंगलुरु या टेक ऑफ़िस सीन के लिए।" },
    positive: "Wide interior photograph, empty glass-walled tech office at night, glowing monitor on minimal desk, cool overhead strip lights, rainy city skyline outside window, 28mm lens",
    negative: "people, gibberish screen text, cartoon, warped desk, watermark",
    params: "1216×704 · CFG 5.2",
  },
  {
    id: "img-11",
    category: "image",
    title: { en: "Hero Prop Macro (Brass / Leather)", bn: "হিরো প্রপ ম্যাক্রো (পিতল / চামড়া)", hi: "हीरो प्रॉप मैक्रो (पीतल / चमड़ा)" },
    tip: { en: "Replace object name in brackets.", bn: "ব্র্যাকেটে আপনার গল্পের বস্তুটি বসান।", hi: "ब्रैकेट में अपनी कहानी की वस्तु लिखें।" },
    positive: "Macro studio photograph, [antique brass diya / pocket watch / wax-sealed letter] on dark matte slate surface, fine scratches, natural patina, soft directional rim light, 100mm macro lens",
    negative: "hands, fingers, person, cartoon, blurry, watermark, text",
    params: "1024×1024 · CFG 5.0",
  },
  {
    id: "img-12",
    category: "image",
    title: { en: "Golden Hour Exterior Walk", bn: "গোল্ডেন আওয়ারে বাইরে হাঁটার শট", hi: "गोल्डन आवर में बाहर चलने का शॉट" },
    tip: { en: "Natural backlit rim hair glow.", bn: "বিকেলের সোনালী ব্যাকলাইট লুকের জন্য।", hi: "शाम की सुनहरी बैकलाइट के लिए।" },
    positive: "Candid medium wide photograph, [CHARACTER NAME] walking away slightly turning head back, [OUTFIT], golden hour backlit sunlight through trees, soft dust haze, natural shadows, 50mm lens",
    negative: IMG_NEG,
    params: "1216×704 · CFG 5.0",
  },
  {
    id: "img-13",
    category: "image",
    title: { en: "Rain Window Silhouette", bn: "বৃষ্টির জানালার পাশে সিলুয়েট", hi: "बारिश की खिड़की के पास सिल्हूट" },
    tip: { en: "Reflective mood beat.", bn: "মন খারাপ বা গভীর চিন্তার দৃশ্যে।", hi: "उदास या गहरी सोच वाले सीन के लिए।" },
    positive: "Moody side-profile film still, [CHARACTER NAME] standing beside rain-streaked glass window at dusk, city bokeh outside, soft cool blue fill on cheek, gentle reflection on glass, 50mm lens",
    negative: IMG_NEG,
    params: "1216×704 · CFG 5.0",
  },
  {
    id: "img-14",
    category: "image",
    title: { en: "Theatrical Film Poster Key Art", bn: "সিনেমা পোস্টার কি-আর্ট (টেক্সট ছাড়া)", hi: "फ़िल्म पोस्टर की-आर्ट (बिना टेक्स्ट)" },
    tip: { en: "Add title later in Canva/Editor.", bn: "টাইটেল পরে এডিটরে বসাবেন।", hi: "टाइटल बाद में एडिटर में जोड़ें।" },
    positive: "Theatrical film poster composition, central dramatic portrait of [CHARACTER NAME], dark clean negative space at top and bottom for title layout, warm amber vs cool teal split lighting, atmospheric fog, 85mm lens",
    negative: `${IMG_NEG}, letters, typography, logo, title text`,
    params: "832×1216 · CFG 5.5",
  },
  {
    id: "img-15",
    category: "image",
    title: { en: "Wedding / Festive Group Frame", bn: "বিয়ে / উৎসবের গ্রুপ ফ্রেম", hi: "शादी / उत्सव का ग्रुप फ़्रेम" },
    tip: { en: "Focus on 1 hero couple, blur crowd.", bn: "প্রধান দুজনকে ফোকাসে রেখে ভিড় ব্লার করুন।", hi: "मुख्य जोड़े को फोकस में रखें, भीड़ ब्लर करें।" },
    positive: "Candid wedding photograph, [BRIDE & GROOM] centered in sharp focus, traditional red-gold attire, warm marigold lights and softly blurred guests in background, shallow DOF, 50mm lens",
    negative: `${IMG_NEG}, distorted crowd faces, duplicate face`,
    params: "1216×704 · CFG 5.0",
  },
  {
    id: "img-16",
    category: "image",
    title: { en: "Storybook Watercolor Illustration", bn: "স্টোরিবুক ওয়াটারকালার ইলাস্ট্রেশন", hi: "स्टोरीबुक वॉटरकलर इलस्ट्रेशन" },
    tip: { en: "For Story Book mode only.", bn: "শুধু স্টোরিবুক মোডের জন্য।", hi: "केवल स्टोरीबुक मोड के लिए।" },
    positive: "Warm literary watercolor and ink illustration, [SCENE SUBJECT & ACTION], [SETTING & PROP], soft paper grain texture, muted golden shadows, expressive brushwork",
    negative: "photoreal, 3d render, text, letters, watermark, blurry",
    params: "1216×704 · CFG 5.5",
  },
  {
    id: "img-17",
    category: "image",
    title: { en: "2D Graphic Novel Comic Panel", bn: "২ডি গ্রাফিক নভেল কমিক প্যানেল", hi: "2डी ग्राफ़िक नॉवेल कॉमिक पैनल" },
    tip: { en: "Add speech bubbles in app editor.", bn: "স্পিচ বাবল অ্যাপ এডিটরে বসান।", hi: "स्पीच बबल ऐप एडिटर में लगाएँ।" },
    positive: "2D graphic novel comic panel art, [CHARACTER & ACTION], dynamic camera angle, dramatic rim lighting, cel shading, bold ink outlines",
    negative: "text, speech bubbles, letters, photoreal, blurry, watermark",
    params: "1216×704 · CFG 5.5",
  },
  {
    id: "img-18",
    category: "image",
    title: { en: "Inpaint Fix: Remove Extra Limb", bn: "ইনপেইন্ট ফিক্স: এক্সট্রা পা/হাত মোছা", hi: "इनपेंट फ़िक्स: अतिरिक्त पैर/हाथ हटाएँ" },
    tip: { en: "Mask ONLY bad limb; describe floor/wall only.", bn: "শুধু ভুল অংশ মাস্ক করে পেছনের ফ্লোর/দেওয়াল লিখুন।", hi: "केवल ग़लत अंग मास्क करें; पीछे का फ़र्श/दीवार लिखें।" },
    positive: "Clean natural [wooden floor / plain painted wall], soft matching shadow, seamless surface texture",
    negative: "extra leg, extra limb, third leg, foot, shoe, deformed anatomy, seam, blurry patch",
    params: "Strength 0.85 · Mask Blur 12",
  },

  // === VIDEO (10) ===
  {
    id: "vid-01",
    category: "video",
    title: { en: "Slow Dolly-In Reveal", bn: "স্লো ডলি-ইন রিভিল", hi: "स्लो डॉली-इन रिवील" },
    tip: { en: "Best for emotional peaks.", bn: "আবেগঘন মুহূর্তের জন্য সেরা।", hi: "भावुक पलों के लिए सबसे अच्छा।" },
    positive: "Slow steady dolly-in toward [CHARACTER NAME] face, subtle breathing and blinking, eyes soften toward camera, gentle curtain sway behind, consistent warm lamp lighting",
    negative: VID_NEG,
    params: "5s · 24fps",
  },
  {
    id: "vid-02",
    category: "video",
    title: { en: "Locked-Off Dialogue Shot", bn: "স্থির ক্যামেরা ডায়লগ শট", hi: "लॉक्ड-ऑफ़ संवाद शॉट" },
    tip: { en: "Prevents background warping.", bn: "ব্যাকগ্রাউন্ড বেঁকে যাওয়া রোধ করে।", hi: "बैकग्राउंड टेढ़ा होने से रोकता है।" },
    positive: "Static locked-off tripod shot, [CHARACTER NAME] speaks softly with natural head nod and calm hand gesture, exact wardrobe continuity, subtle background light flicker",
    negative: VID_NEG,
    params: "5s · 24fps",
  },
  {
    id: "vid-03",
    category: "video",
    title: { en: "Gentle Pan Across Room", bn: "ঘর জুড়ে ধীর প্যান শট", hi: "कमरे में धीमा पैन शॉट" },
    tip: { en: "Great opening establishing clip.", bn: "শুরুতে জায়গা দেখানোর জন্য দারুণ।", hi: "शुरू में लोकेशन दिखाने के लिए बढ़िया।" },
    positive: "Smooth slow horizontal pan left to right across [ROOM SETTING], revealing [PROPS] and finally [CHARACTER NAME] seated by window, natural dust motes drifting in warm beam",
    negative: VID_NEG,
    params: "5s · 24fps",
  },
  {
    id: "vid-04",
    category: "video",
    title: { en: "Slow Walk Tracking Shot", bn: "ধীর হাঁটার ট্র্যাকিং শট", hi: "धीमे चलने का ट्रैकिंग शॉट" },
    tip: { en: "One clear direction only.", bn: "একটিই সোজা দিক রাখুন।", hi: "केवल एक सीधी दिशा रखें।" },
    positive: "Smooth handheld side-tracking shot, [CHARACTER NAME] walks calmly left-to-right along [LOCATION], fabric gently swaying, city lights passing softly in background bokeh",
    negative: VID_NEG,
    params: "5s · 24fps",
  },
  {
    id: "vid-05",
    category: "video",
    title: { en: "Rain & Window Atmosphere", bn: "বৃষ্টি ও জানালার পরিবেশ", hi: "बारिश और खिड़की का माहौल" },
    tip: { en: "Ambient B-roll filler.", bn: "বি-রোল বা ট্রানজিশন ক্লিপ।", hi: "बी-रोल या ट्रांज़िशन क्लिप।" },
    positive: "Static close-up through rain-streaked glass window, raindrops sliding steadily downward, [CHARACTER NAME] silhouette breathing softly behind, blurred glowing streetlights",
    negative: VID_NEG,
    params: "5s · 24fps",
  },
  {
    id: "vid-06",
    category: "video",
    title: { en: "Turning Head Over Shoulder", bn: "কাঁধের ওপর দিয়ে ফিরে তাকানো", hi: "कंधे के ऊपर से मुड़कर देखना" },
    tip: { en: "Creates instant suspense.", bn: "মুহূর্তে সাসপেন্স তৈরি করে।", hi: "तुरंत सस्पेंस बनाता है।" },
    positive: "Slow subtle push-in from behind, [CHARACTER NAME] pauses and turns head slowly over right shoulder toward light, slight hair motion, tense stillness, cool rim lighting",
    negative: VID_NEG,
    params: "4–5s · 24fps",
  },
  {
    id: "vid-07",
    category: "video",
    title: { en: "Drone Aerial City Reveal", bn: "ড্রোন এরিয়াল সিটি রিভিল", hi: "ड्रोन एरियल सिटी रिवील" },
    tip: { en: "Establishing transition between scenes.", bn: "সিন বদলানোর ট্রানজিশন শট।", hi: "सीन बदलने का ट्रांज़िशन शॉट।" },
    positive: "Smooth slow aerial drone glide forward over [CITY NIGHT SKYLINE], soft traffic light trails below, approaching glowing high-rise window, steady horizon",
    negative: VID_NEG,
    params: "5s · 24fps",
  },
  {
    id: "vid-08",
    category: "video",
    title: { en: "Hand Interaction Insert", bn: "হাতের ক্লোজ-আপ ইনসার্ট শট", hi: "हाथ के क्लोज़-अप इंसर्ट शॉट" },
    tip: { en: "Keep fingers simple & slow.", bn: "আঙুলের মুভমেন্ট ধীর ও সহজ রাখুন।", hi: "उंगलियों की हरकत धीमी और सरल रखें।" },
    positive: "Macro close-up, [CHARACTER HAND] slowly picks up [PROP] from wooden table, gentle natural shadow shift, soft warm practical light, steady focus",
    negative: `${VID_NEG}, extra fingers, distorted hand`,
    params: "4s · 24fps",
  },
  {
    id: "vid-09",
    category: "video",
    title: { en: "Pull-Back Ending Shot", bn: "ধীরে পিছিয়ে আসা এন্ডিং শট", hi: "पीछे हटता हुआ एंडिंग शॉट" },
    tip: { en: "Emotional scene closing.", bn: "দৃশ্য বা গল্প শেষ করার জন্য।", hi: "सीन या कहानी समाप्त करने के लिए।" },
    positive: "Slow steady dolly-out pulling backward from [CHARACTER NAME] standing alone in [ROOM], doorway framing expands, lights dim gently, calm lingering silence",
    negative: VID_NEG,
    params: "5s · 24fps",
  },
  {
    id: "vid-10",
    category: "video",
    title: { en: "Rack Focus Foreground → Subject", bn: "র‍্যাক ফোকাস (সামনে থেকে মুখ)", hi: "रैक फ़ोकस (आगे से चेहरा)" },
    tip: { en: "High-cinema visual polish.", bn: "সিনেম্যাটিক লুকের জন্য।", hi: "सिनेमैटिक लुक के लिए।" },
    positive: "Static medium shot with smooth rack focus shifting from blurred [FOREGROUND PROP] to sharp focus on [CHARACTER NAME] eyes, steady warm key lighting",
    negative: VID_NEG,
    params: "4s · 24fps",
  },

  // === AUDIO (8) ===
  {
    id: "aud-01",
    category: "audio",
    title: { en: "Warm Film Narrator (Voiceover)", bn: "উষ্ণ সিনেমা নারেটর (ভয়েসওভার)", hi: "गर्म फ़िल्म नैरेटर (वॉइसओवर)" },
    tip: { en: "Add [pause] for breathing beats.", bn: "বিরতির জন্য [pause] ব্যবহার করুন।", hi: "ठहराव के लिए [pause] जोड़ें।" },
    positive: "Calm mature voice, intimate storytelling tone, slow measured pace, soft breath pauses [pause], warm close-mic studio clarity",
    negative: "clipping, hiss, robotic tone, echo, background hum",
  },
  {
    id: "aud-02",
    category: "audio",
    title: { en: "Whispered Emotional Line", bn: "ফিসফিস করে আবেগঘন ডায়লগ", hi: "फुसफुसाया हुआ भावुक संवाद" },
    tip: { en: "Great for late-night confessions.", bn: "রাতের ব্যক্তিগত সংলাপের জন্য।", hi: "रात के निजी संवादों के लिए।" },
    positive: "Soft whispered female voice, vulnerable quiet emotion, gentle breathy delivery, slightly trembling pause [pause], dry studio recording",
    negative: "distortion, loud pop, sibilance, metallic reverb",
  },
  {
    id: "aud-03",
    category: "audio",
    title: { en: "Tense Confrontation Delivery", bn: "উত্তেজনাপূর্ণ সংলাপ ডেলিভারি", hi: "तनावपूर्ण संवाद डिलीवरी" },
    tip: { en: "Firm pace without shouting.", bn: "চিৎকার ছাড়াই দৃঢ় কণ্ঠ।", hi: "चिल्लाए बिना मज़बूत आवाज़।" },
    positive: "Firm controlled male voice, low register, crisp articulation, restrained tension, deliberate pause before final word [pause]",
    negative: "clipping, shrill shout, echo, robotic artifact",
  },
  {
    id: "aud-04",
    category: "audio",
    title: { en: "Emotional Piano & Strings Score", bn: "আবেগঘন পিয়ানো ও স্ট্রিংস মিউজিক", hi: "भावुक पियानो व स्ट्रिंग्स संगीत" },
    tip: { en: "Keep low under dialogue (-14 dB).", bn: "ডায়লগের নিচে -14 dB রাখুন।", hi: "डायलॉग के नीचे -14 dB रखें।" },
    positive: "Minimalist cinematic underscore, 72 BPM, soft felt piano and warm cello drone, bittersweet melancholic mood, spacious mix leaving midrange room for dialogue",
    negative: "loud drums, vocals, clipping, harsh synth",
  },
  {
    id: "aud-05",
    category: "audio",
    title: { en: "Midnight Suspense Underscore", bn: "রাতের সাসপেন্স ব্যাকগ্রাউন্ড স্কোর", hi: "आधी रात का सस्पेंस स्कोर" },
    tip: { en: "Subtle heartbeat tension.", bn: "ধীর থ্রিলার টেনশনের জন্য।", hi: "धीमे थ्रिलर तनाव के लिए।" },
    positive: "Dark atmospheric thriller score, 84 BPM, low pulsing bass synth, sparse muted strings, rising subtle tension, clean modern mix",
    negative: "upbeat pop, vocals, clipping, sudden loudness",
  },
  {
    id: "aud-06",
    category: "audio",
    title: { en: "Night Rain on Glass (SFX)", bn: "জানালায় রাতের বৃষ্টির শব্দ (SFX)", hi: "खिड़की पर रात की बारिश (SFX)" },
    tip: { en: "Seamless ambient room bed.", bn: "একটানা ব্যাকগ্রাউন্ড অ্যাম্বিয়েন্স।", hi: "लगातार बैकग्राउंड एम्बिएंस।" },
    positive: "Soft steady night rain pattering against glass apartment window, muffled distant city traffic hum, cozy indoor room tone, 20s loopable stereo",
    negative: "thunder crack, wind howl distortion, hiss, clipping",
  },
  {
    id: "aud-07",
    category: "audio",
    title: { en: "Soft Footsteps & Bangles (Foley)", bn: "ধীর পায়ের শব্দ ও চুড়ির রিনিঝিনি", hi: "धीमे क़दम व चूड़ियों की खनक" },
    tip: { en: "Authentic Indian interior detail.", bn: "বাস্তবিক ভারতীয় ঘরের ডিটেইল।", hi: "असली भारतीय घर का एहसास।" },
    positive: "Subtle bare footsteps on polished wooden floor paired with soft delicate glass bangle clink, close dry room mic, natural gentle pacing, 6s",
    negative: "heavy stomp, echo hall, background chatter, hiss",
  },
  {
    id: "aud-08",
    category: "audio",
    title: { en: "Podcast / Audio Story Intro", bn: "পডকাস্ট / অডিও স্টোরি ইন্ট্রো", hi: "पॉडकास्ट / ऑडियो स्टोरी इंट्रो" },
    tip: { en: "Clean hook + soft acoustic bed.", bn: "পরিষ্কার ও আকর্ষণীয় শুরু।", hi: "साफ़ और आकर्षक शुरुआत।" },
    positive: "Warm acoustic guitar arpeggio, 90 BPM, gentle uplifting opening chord fading under narration after 4 seconds, studio clean stereo",
    negative: "distortion, heavy percussion, vocals, harsh treble",
  },

  // === TEXT / STORY / BOOKS (8) ===
  {
    id: "txt-01",
    category: "text",
    title: { en: "Semantic 2-Line Storyboard Shot", bn: "সিম্যান্টিক ২-লাইনের স্টোরিবোর্ড শট", hi: "सिमेंटिक 2-लाइन स्टोरीबोर्ड शॉट" },
    tip: { en: "Forces tight Prev→Curr→Next continuity.", bn: "Prev→Curr→Next কন্টিনিউয়েশন বজায় রাখে।", hi: "Prev→Curr→Next कंसिस्टेंसी बनाए रखता है।" },
    positive: "Write ONE shot in JSON (title, location, cameraMove, characterMotion, visualPrompt). Keep visualPrompt pure English, MAX 2 lines (25–40 words), exact face/wardrobe/prop continuation from previous shot. Dialogue text strictly in [STORY LANGUAGE].",
  },
  {
    id: "txt-02",
    category: "text",
    title: { en: "Character Bible Builder", bn: "ক্যারেক্টার বাইবেল তৈরির প্রম্পট", hi: "कैरेक्टर बाइबल बनाने का प्रॉम्प्ट" },
    tip: { en: "Lock age, marks & voice once.", bn: "বয়স, বিন্দি/চিহ্ন ও স্বভাব একবারই লক করুন।", hi: "उम्र, चिन्ह और स्वभाव एक बार लॉक करें।" },
    positive: "Create a concise Character Card for [NAME]: age, exact skin/face/hair features, 1 signature mark (e.g., centered red bindi), default outfit, emotional flaw, speaking style. Output short bullet keywords only.",
  },
  {
    id: "txt-03",
    category: "text",
    title: { en: "Bengali/Hindi Literary Story Page", bn: "বাংলা/হিন্দি সাহিত্যিক স্টোরিবুক পেজ", hi: "बंगाली/हिंदी साहित्यिक स्टोरीबुक पेज" },
    tip: { en: "Prose in native language, image prompt in EN.", bn: "গল্প বাংলায়/হিন্দিতে, ইমেজ প্রম্পট ইংরেজিতে।", hi: "कहानी अपनी भाषा में, इमेज प्रॉम्प्ट इंग्लिश में।" },
    positive: "Write 2 flowing literary paragraphs (55–85 words) strictly in [Bengali / Hindi] weaving setting, prop, mood, and dialogue. Then add '---IMAGE_PROMPT_EN---' followed by a 2-line pure English visual prompt (no text, no filler).",
  },
  {
    id: "txt-04",
    category: "text",
    title: { en: "Comic Panel Script (JSON)", bn: "কমিক প্যানেল স্ক্রিপ্ট (JSON)", hi: "कॉमिक पैनल स्क्रिप्ट (JSON)" },
    tip: { en: "Punchy bubbles + clean EN prompt.", bn: "ছোট ডায়লগ বাবল + পরিষ্কার ইংরেজি প্রম্পট।", hi: "छोटे संवाद बबल + साफ़ इंग्लिश प्रॉम्प्ट।" },
    positive: "Return ONLY JSON {title, caption, speech, sfx, imagePromptEn}. Keep caption/speech/sfx in [LANGUAGE] (caption <=8w, speech <=12w, sfx <=2w). imagePromptEn strictly pure English, 2D comic style, bold ink outlines.",
  },
  {
    id: "txt-05",
    category: "text",
    title: { en: "Strict Literal Prompt Translator", bn: "হুবহু ইংরেজি প্রম্পট অনুবাদক", hi: "सटीक इंग्लिश प्रॉम्प्ट ट्रांसलेटर" },
    tip: { en: "Translates without inventing objects.", bn: "নিজে থেকে বাড়তি কিছু না যোগ করে অনুবাদ করে।", hi: "बिना कुछ जोड़े सटीक अनुवाद करता है।" },
    positive: "Translate all non-English words strictly into pure English image keywords. ZERO invention, ZERO extra objects or lighting, keep existing English tags and character names intact.",
  },
  {
    id: "txt-06",
    category: "text",
    title: { en: "Tight Dialogue Rewrite", bn: "সংক্ষিপ্ত ও স্বাভাবিক ডায়লগ রি-রাইট", hi: "संक्षिप्त व स्वाभाविक संवाद री-राइट" },
    tip: { en: "Makes AI dialogue sound human.", bn: "ডায়লগকে স্বাভাবিক ও মানুষের মতো করে।", hi: "संवाद को असली और मानवीय बनाता है।" },
    positive: "Rewrite this dialogue strictly in [LANGUAGE] so it sounds spoken, natural, and emotionally restrained. Max 14 words per line. Remove stiff bookish phrasing. Line: [PASTE LINE]",
  },
  {
    id: "txt-07",
    category: "text",
    title: { en: "Hero Prop Extractor", bn: "গল্প থেকে হিরো প্রপ বের করা", hi: "कहानी से हीरो प्रॉप निकालना" },
    tip: { en: "Comma-separated concrete nouns only.", bn: "শুধু কমা-সেপারেটেড বস্তুর নাম বের করে।", hi: "केवल कॉमा से अलग वस्तु नाम निकालता है।" },
    positive: "Extract 4–6 concrete physical hero props from this scene (1–3 words each, pure English, comma-separated, no numbers or explanations). Scene: [PASTE SCENE]",
  },
  {
    id: "txt-08",
    category: "text",
    title: { en: "YouTube Title & Hook Generator", bn: "ইউটিউব টাইটেল ও হুক জেনারেটর", hi: "यूट्यूब टाइटल और हुक जनरेटर" },
    tip: { en: "Short emotional hooks.", bn: "ছোট ও আকর্ষণীয় হুক লাইন।", hi: "छोटी व आकर्षक हुक लाइनें।" },
    positive: "Generate 3 short cinematic titles and 2 opening 1-line hooks in [LANGUAGE] for this film: [LOGLINE]. Avoid clickbait clichés; keep emotion grounded.",
  },
];
