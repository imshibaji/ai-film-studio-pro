import { GuideLang } from "./promptGuideData";

export interface MultiCharScenario {
  id: string;
  modality: "IMAGE" | "VIDEO" | "AUDIO";
  groupTag: Record<GuideLang, string>;
  title: Record<GuideLang, string>;
  whenToUse: Record<GuideLang, string>;
  modifyHint: Record<GuideLang, string>;
  positive: string;
  negative?: string;
  params: string;
}

export const MULTI_CHAR_HEADER: Record<
  GuideLang,
  { heading: string; subtitle: string; formulaLabel: string; formula: string }
> = {
  en: {
    heading: "Multi-Character, Multi-Action & Background Reaction Guide",
    subtitle:
      "Simple, modular templates for placing 2–4 different characters in ONE shot—each with a unique outfit, pose, action (standing, sitting, running, stopping), environment depth, and background reaction.",
    formulaLabel: "Easy 5-Slot Formula (just replace [BRACKETS])",
    formula:
      "[SHOT & LENS] + [LEFT: Char A — outfit & action] + [CENTER: Char B — outfit & action] + [RIGHT: Char C — outfit & action] + [ENVIRONMENT & LIGHTING] + [BACKGROUND REACTION]",
  },
  bn: {
    heading: "একাধিক ক্যারেক্টার, ভিন্ন অ্যাকশন ও ব্যাকগ্রাউন্ড রিঅ্যাকশন গাইড",
    subtitle:
      "একই ফ্রেম বা একই শটে ২–৪ জন আলাদা ক্যারেক্টার—কারো আলাদা পোশাক, কেউ দাঁড়িয়ে, কেউ বসে, কেউ ছুটে আসছে, কেউ থামাচ্ছে—এবং পেছনের পরিবেশের প্রতিক্রিয়া (Background Reaction)সহ ইমেজ, ভিডিও ও অডিও প্রম্পট তৈরির সহজ গাইড।",
    formulaLabel: "সহজ ৫-স্লট ফর্মুলা (শুধু [BRACKETS]-এর লেখা বদলে নিন)",
    formula:
      "[SHOT & LENS] + [LEFT: Char A — পোশাক ও অ্যাকশন] + [CENTER: Char B — পোশাক ও অ্যাকশন] + [RIGHT: Char C — পোশাক ও অ্যাকশন] + [ENVIRONMENT & LIGHTING] + [BACKGROUND REACTION]",
  },
  hi: {
    heading: "मल्टी-कैरेक्टर, अलग एक्शन और बैकग्राउंड रिएक्शन गाइड",
    subtitle:
      "एक ही शॉट या फ्रेम में 2–4 अलग कैरेक्टर—अलग स्टाइल, कोई खड़ा है, कोई बैठा है, कोई दौड़कर आ रहा है, कोई रोक रहा है—और बैकग्राउंड के रिएक्शन के साथ इमेज, वीडियो व ऑडियो प्रॉम्प्ट बनाने की आसान गाइड।",
    formulaLabel: "आसान 5-स्लॉट फ़ॉर्मूला (सिर्फ़ [BRACKETS] बदलें)",
    formula:
      "[SHOT & LENS] + [LEFT: Char A — कपड़े व एक्शन] + [CENTER: Char B — कपड़े व एक्शन] + [RIGHT: Char C — कपड़े व एक्शन] + [ENVIRONMENT & LIGHTING] + [BACKGROUND REACTION]",
  },
};

export const MULTI_CHAR_RULES: Array<{
  title: Record<GuideLang, string>;
  body: Record<GuideLang, string>;
}> = [
  {
    title: {
      en: "1. Lock Positions (Left · Center · Right)",
      bn: "১. অবস্থান ভাগ করে দিন (Left · Center · Right)",
      hi: "1. पोज़िशन तय करें (Left · Center · Right)",
    },
    body: {
      en: "Always pin each character to a side or depth (left foreground, center midground, right background) so faces and clothes never merge.",
      bn: "প্রতিটি ক্যারেক্টারকে আলাদা জায়গায় রাখুন (বাম সামনে, মাঝখানে, ডান পেছনে)—এতে কারো মুখ বা পোশাক একজনের সঙ্গে আরেকজনের মিশে যাবে না।",
      hi: "हर कैरेक्टर की जगह तय करें (बाएँ, बीच में, दाएँ)—इससे चेहरे और कपड़े आपस में मिक्स नहीं होते।",
    },
  },
  {
    title: {
      en: "2. Give One Clear Action Verb per Person",
      bn: "২. প্রত্যেকের জন্য একটি স্পষ্ট অ্যাকশন লিখুন",
      hi: "2. हर व्यक्ति के लिए एक साफ़ एक्शन लिखें",
    },
    body: {
      en: "Separate actions with short phrases: 'Char A sitting calmly', 'Char B rushing forward', 'Char C raising hand to stop him'.",
      bn: "প্রতিটি চরিত্রের কাজ আলাদাভাবে লিখুন: যেমন ‘একজন শান্তভাবে বসে আছে’, ‘আরেকজন দৌড়ে আসছে’, ‘তৃতীয়জন হাত তুলে থামাচ্ছে’।",
      hi: "हर किरदार का काम अलग लिखें: जैसे ‘एक बैठा है’, ‘दूसरा दौड़कर आ रहा है’, ‘तीसरा हाथ उठाकर रोक रहा है’।",
    },
  },
  {
    title: {
      en: "3. Prevent Outfit / Color Bleed",
      bn: "৩. পোশাক ও রঙ মিশে যাওয়া আটকান",
      hi: "3. कपड़े और रंग मिक्स होने से रोकें",
    },
    body: {
      en: "Give each person a distinct color contrast (e.g., red saree, navy jacket, beige kurta) so the AI separates their identities cleanly.",
      bn: "প্রত্যেকের পোশাকে আলাদা রঙ রাখুন (যেমন লাল শাড়ি, নেভি জ্যাকেট, বেজ কুর্তা)—এতে AI সহজেই সবাইকে আলাদা রাখতে পারে।",
      hi: "हर किरदार के कपड़ों में अलग रंग रखें (जैसे लाल साड़ी, नेवी जैकेट, बेज कुर्ता)—AI उन्हें साफ़ अलग रखेगा।",
    },
  },
  {
    title: {
      en: "4. Add Background Reaction Last",
      bn: "৪. সবার শেষে ব্যাকগ্রাউন্ডের প্রতিক্রিয়া যোগ করুন",
      hi: "4. अंत में बैकग्राउंड का रिएक्शन जोड़ें",
    },
    body: {
      en: "End with how the crowd, dust, rain, wind, or lights react to the action (e.g., 'passersby turning heads, dust kicked up, swaying lamps').",
      bn: "প্রম্পটের শেষে লিখুন আশেপাশের মানুষ, ধুলো, বৃষ্টি বা আলো কীভাবে রিঅ্যাক্ট করছে (যেমন: ‘পথচারীরা তাকিয়ে আছে, পায়ে ধুলো উড়ছে’)।",
      hi: "प्रॉम्प्ट के अंत में लिखें कि भीड़, धूल, बारिश या रोशनी कैसे रिएक्ट कर रही है।",
    },
  },
];

export const MULTI_CHAR_SCENARIOS: MultiCharScenario[] = [
  {
    id: "mc-img-mixed-actions",
    modality: "IMAGE",
    groupTag: {
      en: "Mixed Actions · 3 Characters",
      bn: "ভিন্ন অ্যাকশন · ৩ ক্যারেক্টার",
      hi: "अलग एक्शन · 3 कैरेक्टर",
    },
    title: {
      en: "Standing + Sitting + Running & Stopping in One Frame",
      bn: "একই ফ্রেমে: বসে থাকা + দৌড়ে আসা + হাত তুলে থামানো",
      hi: "एक ही फ्रेम में: बैठा + दौड़कर आना + हाथ उठाकर रोकना",
    },
    whenToUse: {
      en: "Dramatic confrontation, market rescue, or street/station action beat with 3 distinct roles.",
      bn: "নাটকীয় সংঘাত, রাস্তায় বা স্টেশনে হঠাৎ ঘটে যাওয়া দৃশ্য যেখানে ৩ জনের কাজ সম্পূর্ণ আলাদা।",
      hi: "ड्रामैटिक सीन, बाज़ार या स्टेशन पर जहाँ 3 अलग किरदार अलग-अलग एक्शन कर रहे हों।",
    },
    modifyHint: {
      en: "Swap [LEFT], [CENTER], [RIGHT] outfits, ages, and [LOCATION]. Keep distinct colors.",
      bn: "[LEFT], [CENTER], [RIGHT]-এর পোশাক, বয়স ও [LOCATION] বদলে নিলেই নতুন দৃশ্য তৈরি হবে।",
      hi: "[LEFT], [CENTER], [RIGHT] के कपड़े, उम्र और [LOCATION] बदलकर तुरंत नया सीन बनाएँ।",
    },
    positive:
      "Wide cinematic candid photograph, 28mm lens, natural depth of field. On the LEFT foreground, [OLDER MAN in beige kurta] sitting calmly on a wooden bench holding a teacup. In the CENTER midground, [YOUNG WOMAN in red cotton saree] rushing forward urgently, hair and pallu trailing behind. On the RIGHT midground, [MAN in dark navy jacket] standing firmly with outstretched arm raised to stop her. Setting: [crowded Kolkata rain-slick street at dusk], warm shopfront glow vs cool blue sky. Background reaction: startled pedestrians turning their heads, splashing puddles, soft motion blur on runners.",
    negative:
      "merged bodies, swapped faces, identical clothing, extra limbs, extra hands, cartoon, anime, illustration, blurry main faces, watermark, text",
    params: "1280×720 (16:9) · 30 steps · CFG 5.0 · SDXL / FLUX / Imagen",
  },
  {
    id: "mc-img-style-contrast",
    modality: "IMAGE",
    groupTag: {
      en: "Style Contrast · Indoor/Outdoor",
      bn: "স্টাইল কনট্রাস্ট · ইনডোর/আউটডোর",
      hi: "स्टाइल कॉन्ट्रास्ट · इनडोर/आउटडोर",
    },
    title: {
      en: "Different Outfits, Moods & Layered Environment Depth",
      bn: "ভিন্ন পোশাক, ভিন্ন মুড এবং স্তরভিত্তিক পরিবেশ (Depth)",
      hi: "अलग कपड़े, अलग मूड और लेयर्ड माहौल",
    },
    whenToUse: {
      en: "Contrasting rich vs simple characters, calm interior vs chaotic street outside a window.",
      bn: "দুই ভিন্ন জগতের চরিত্র—ভেতরে শান্ত পরিবেশ আর জানালার বাইরে ঝড় বা ব্যস্ত রাস্তার প্রতিক্রিয়া।",
      hi: "दो अलग माहौल—अंदर शांत कमरा और बाहर खिड़की के उस पार बारिश/भीड़ का रिएक्शन।",
    },
    modifyHint: {
      en: "Edit [CHAR A] calm tone, [CHAR B] tense tone, and [OUTSIDE WINDOW REACTION].",
      bn: "[CHAR A]-এর শান্ত ভাব, [CHAR B]-এর টেনশন এবং [OUTSIDE WINDOW REACTION] আপনার গল্প অনুযায়ী বদলান।",
      hi: "[CHAR A], [CHAR B] का मूड और [OUTSIDE WINDOW REACTION] अपनी कहानी के अनुसार बदलें।",
    },
    positive:
      "Cinematic split-depth photograph, 35mm lens. Foreground RIGHT inside warm cafe: [CHAR A, woman in cream silk saree] seated quietly reading a letter, calm expression. Midground LEFT near doorway: [CHAR B, man in wrinkled olive shirt] standing tense, glancing toward the street. Background through large glass window: [heavy evening rain, blurred traffic lights, rushing silhouettes holding umbrellas reacting to a sudden gust of wind]. Warm tungsten interior vs cold rainy blue exterior.",
    negative:
      "cartoon, anime, 3d render, flat lighting, cloned faces, mixed outfits, distorted hands, extra fingers, watermark, text",
    params: "1280×720 (16:9) · 28–30 steps · CFG 5.0",
  },
  {
    id: "mc-vid-multi-action",
    modality: "VIDEO",
    groupTag: {
      en: "Video · Multi-Motion",
      bn: "ভিডিও · একাধিক মুভমেন্ট",
      hi: "वीडियो · मल्टी-मोशन",
    },
    title: {
      en: "One Runs In, One Raises Hand to Stop, Crowd Reacts",
      bn: "একজন ছুটে আসছে, আরেকজন থামাচ্ছে, পেছনের ভিড় তাকাচ্ছে",
      hi: "एक दौड़कर आता है, दूसरा रोकता है, भीड़ देखती है",
    },
    whenToUse: {
      en: "Dynamic 5–8s action shot on Wan 2.1, Kling, Veo 3, or LTX with clear subject motion.",
      bn: "Wan 2.1, Kling, Veo 3 বা LTX-এ ৫–৮ সেকেন্ডের ডাইনামিক মাল্টি-ক্যারেক্টার অ্যাকশন শট।",
      hi: "Wan 2.1, Kling, Veo 3 या LTX में 5–8 सेकंड का डायনামिक मल्टी-कैरेक्टर एक्शन शॉट।",
    },
    modifyHint: {
      en: "Keep ONE camera move only. Change [ACTION A], [ACTION B], and [BG REACTION].",
      bn: "ক্যামেরা মুভ একটাই রাখুন। শুধু [ACTION A], [ACTION B] ও [BG REACTION] বদলে নিন।",
      hi: "सिर्फ़ एक कैमरा मूव रखें। [ACTION A], [ACTION B] और [BG REACTION] बदलें।",
    },
    positive:
      "Smooth handheld tracking shot following from right to left, 24fps. In the center, [MAN in dark jacket] steps forward and raises his palm firmly to halt the movement. From the left, [WOMAN in red saree] runs into frame, stops abruptly as her dupatta whips forward, breathing heavily. On the far right, [ELDER MAN seated on stool] looks up surprised. Background reaction: street dust swirls around their feet, distant onlookers pause and turn toward them, warm dusk lanterns flicker softly.",
    negative:
      "flicker, morphing faces, swapping clothes, warping limbs, jump cut, camera jitter, watermark, text",
    params: "5–8s · 24fps · 1280×720 · Start from matching Image keyframe",
  },
  {
    id: "mc-vid-chase-watch",
    modality: "VIDEO",
    groupTag: {
      en: "Video · Depth Reaction",
      bn: "ভিডিও · ব্যাকগ্রাউন্ড রিঅ্যাকশন",
      hi: "वीडियो · बैकग्राउंड रिएक्शन",
    },
    title: {
      en: "Calm Foreground Subject While Background Erupts in Motion",
      bn: "সামনের চরিত্র স্থির, পেছনে দৌড়ঝাঁপ ও পরিবেশের প্রতিক্রিয়া",
      hi: "आगे शांत किरदार, पीछे भागदौड़ और तेज़ रिएक्शन",
    },
    whenToUse: {
      en: "Thriller reveal or emotional contrast where the hero freezes while chaos unfolds behind.",
      bn: "থ্রিলার বা ইমোশনাল সিন—যেখানে মূল চরিত্র স্থির দাঁড়িয়ে থাকে আর পেছনে সবাই ছুটোছুটি করে।",
      hi: "थ्रिलर या इमोशनल सीन जहाँ मुख्य किरदार शांत रहे और पीछे अफ़रा-तफ़री चले।",
    },
    modifyHint: {
      en: "Replace [HERO], [STILL POSE], and [BG CHAOS] (crowd, rain, birds, leaves).",
      bn: "[HERO], [STILL POSE] এবং [BG CHAOS] (ভিড়, বৃষ্টি, পাখি, পাতা) সহজেই পরিবর্তন করুন।",
      hi: "[HERO], [STILL POSE] और [BG CHAOS] (भीड़, बारिश, पत्ते) आसानी से बदलें।",
    },
    positive:
      "Slow subtle dolly-in toward [HERO in charcoal coat] standing completely still in center foreground, eyes locked forward with calm resolve. Behind them in soft out-of-focus background: [panicked crowd running past left-to-right, wind blowing dry leaves and newspapers across the plaza, hanging cables swaying overhead]. Crisp golden rim light stays locked on the hero's face, realistic physics, 24fps.",
    negative:
      "flicker, morphing face, extra limbs, frozen background, cartoon motion, watermark, text",
    params: "5–6s · 24fps · Slow dolly-in · Wan / Kling / Veo",
  },
  {
    id: "mc-aud-multi-scene",
    modality: "AUDIO",
    groupTag: {
      en: "Audio · Multi-Voice + SFX",
      bn: "অডিও · মাল্টি-ভয়েস ও SFX",
      hi: "ऑडियो · मल्टी-वॉइस व SFX",
    },
    title: {
      en: "Multi-Character Action Dialogue + Layered Environment SFX",
      bn: "একাধিক চরিত্রের সংলাপ + দৌড়/থামানো SFX + ক্রাউড রিঅ্যাকশন",
      hi: "मल्टी-कैरेक्टर डायलॉग + एक्शन SFX + भीड़ का रिएक्शन",
    },
    whenToUse: {
      en: "Voicebox / ElevenLabs / Suno / Lyria audio planning for multi-character action beats.",
      bn: "একাধিক চরিত্রের কথোপকথনের সঙ্গে পায়ের শব্দ, থামানোর অ্যাকশন ও পেছনের ভিড়ের শব্দ সাজাতে।",
      hi: "कई किरदारों की आवाज़ के साथ कदमों की आवाज़ और बैकग्राउंड माहौल बनाने के लिए।",
    },
    modifyHint: {
      en: "Split each voice into a separate TTS track in Audio Studio. Layer SFX & BGM under -14 dB.",
      bn: "Audio Studio-তে প্রতিটি চরিত্রের ভয়েস আলাদা ট্র্যাকে নিন, আর SFX/BGM -14 dB নিচে রাখুন।",
      hi: "हर किरदार की आवाज़ अलग ट्रैक पर लें और SFX/BGM को -14 dB के नीचे रखें।",
    },
    positive:
      "[VOICE A - Woman, breathless, urgent, fast pace]: Wait—don't leave! [pause 0.3s] | [VOICE B - Man, firm, low calm tone, steady pace]: Stop right there. Let me handle this. | [SFX - Foreground]: rapid running footsteps on wet pavement skidding to a sudden halt, rustling saree/coat fabric. | [BG REACTION]: distant crowd gasp and murmured chatter fading under light evening rain and soft traffic hum. | [BGM]: tense low cello pulse at 78 BPM, ducked -14 dB beneath dialogue.",
    negative:
      "clipping, hiss, distortion, overlapping unreadable speech, robotic voice, sudden cutoff, harsh echo",
    params: "44.1kHz WAV · Dialogue 0 dB · BGM -14 dB · SFX -8 dB",
  },
];
