import { ApiProviderConfig, AudienceProfile, Currency, Language, ShotDivision, StoryScene } from "../../types/studio";

export type CameraMoveCategory = "exterior" | "action" | "drama";

export interface CameraMovePreset {
  value: string;
  bn: string;
  category: CameraMoveCategory;
}

export const CAMERA_MOVE_GROUPS: { id: CameraMoveCategory; labelEn: string; labelBn: string }[] = [
  {
    id: "exterior",
    labelEn: "Exterior, World & City (Hollywood Wide)",
    labelBn: "আউটার শট, বিল্ডিং, অফিস ও শহর (হলিউড)",
  },
  {
    id: "action",
    labelEn: "Action, Chase & Dynamic Moves",
    labelBn: "অ্যাকশন, ধাওয়া ও গতিশীল মুভ",
  },
  {
    id: "drama",
    labelEn: "Drama, Interior & Character Framing",
    labelBn: "ড্রামা, ইনডোর ও চরিত্র ফ্রেমিং",
  },
];

export const CAMERA_MOVE_PRESETS: CameraMovePreset[] = [
  // Exterior, World, Building, Office & City
  { value: "Extreme Wide Establishing Shot", bn: "দূর থেকে পুরো শহর, প্রকৃতি বা বিশাল দৃশ্য", category: "exterior" },
  { value: "Aerial Drone Flyover", bn: "ড্রোন থেকে আকাশে উড়ে শহর/এলাকা দেখানো", category: "exterior" },
  { value: "Bird's-Eye Top-Down Shot", bn: "সোজা ওপর থেকে রাস্তা, ভবন বা অ্যাকশন", category: "exterior" },
  { value: "Building Facade Tilt-Up", bn: "বিল্ডিংয়ের নিচ থেকে ওপরের তলা/আকাশে প্যান", category: "exterior" },
  { value: "City Skyline Reveal", bn: "দূর থেকে পুরো শহরের স্কাইলাইন প্রকাশ", category: "exterior" },
  { value: "Crane Sweep Descent", bn: "উঁচু থেকে ধীরে নিচে নেমে অ্যাকশনে ঢোকা", category: "exterior" },
  { value: "Helicopter Orbit Wide", bn: "বিশাল এলাকা বা বিল্ডিংয়ের চারপাশে হেলিকপ্টার শট", category: "exterior" },
  { value: "Window-to-Exterior Pull-Back", bn: "ঘরের/অফিসের ভেতর থেকে জানালার বাইরে পুরো বিশ্ব", category: "exterior" },
  { value: "Exterior-to-Interior Push-In", bn: "বাইরে বিল্ডিং/রাস্তা থেকে সরাসরি ভেতরে ঢোকা", category: "exterior" },
  { value: "Street-Level Tracking Wide", bn: "রাস্তায় হাঁটা, গাড়ি বা ভিড়ের বড় শট", category: "exterior" },

  // Action, Chase & Dynamic Moves
  { value: "Action Whip Pan", bn: "দ্রুত এক অ্যাকশন থেকে অন্য অ্যাকশনে ঝাঁকানো প্যান", category: "action" },
  { value: "Car Chase Low-Angle Track", bn: "গাড়ি/বাইকের পিছু ধাওয়ার নিচু গতিশীল শট", category: "action" },
  { value: "Steadicam Long Follow", bn: "অ্যাকশনের মাঝে মসৃণ লম্বা ট্র্যাকিং শট", category: "action" },
  { value: "Crash Zoom (Action Punch)", bn: "হঠাৎ দ্রুত জুম ইন করে ধাক্কা বা উত্তেজনা", category: "action" },
  { value: "Handheld Chaos / Combat", bn: "লড়াই, দৌড় বা উত্তেজনার বাস্তবসম্মত কাঁপা শট", category: "action" },
  { value: "Dutch Angle (Tension)", bn: "ক্যামেরা কাত করে বিপদ বা অস্থিরতা দেখানো", category: "action" },
  { value: "Hero Slow-Motion Walk", bn: "ধীর গতিতে নাটকীয় নায়কোচিত প্রবেশ", category: "action" },
  { value: "360° Dynamic Orbit", bn: "অ্যাকশন বা ড্রামার চারপাশে পূর্ণ বৃত্তাকার ঘোরা", category: "action" },

  // Drama, Interior & Character Framing
  { value: "Wide Establishing Shot", bn: "পুরো রুম বা লোকেশন একসাথে দেখাতে", category: "drama" },
  { value: "Slow Dolly Push-In", bn: "আবেগ বাড়াতে ধীরে কাছে যাওয়া", category: "drama" },
  { value: "Slow Dolly Pull-Back", bn: "দৃশ্য বড় করে দেখাতে পিছিয়ে যাওয়া", category: "drama" },
  { value: "Medium Two-Shot", bn: "দুজন চরিত্রকে একসাথে ফ্রেমে রাখা", category: "drama" },
  { value: "Over-the-Shoulder (OTS)", bn: "কথোপকথনের দৃশ্য (কাঁধের পাশ থেকে)", category: "drama" },
  { value: "Close-Up Reaction", bn: "মুখের অভিব্যক্তি ও চোখে ফোকাস", category: "drama" },
  { value: "Extreme Close-Up", bn: "চোখ, ঠোঁট বা সূক্ষ্ম আবেগ", category: "drama" },
  { value: "Detail Insert Shot", bn: "হাত, প্রপস বা গুরুত্বপূর্ণ বস্তু", category: "drama" },
  { value: "Slow Pan Left to Right", bn: "ক্যামেরা ধীরে ডানদিকে ঘোরানো", category: "drama" },
  { value: "Tracking Follow Shot", bn: "চরিত্রের সাথে হেঁটে ফলো করা", category: "drama" },
  { value: "Orbit 180° Arc", bn: "চরিত্রের চারপাশে অর্ধবৃত্তাকার ঘোরা", category: "drama" },
  { value: "Low-Angle Hero Shot", bn: "নিচ থেকে শক্তি ও গাম্ভীর্য দেখাতে", category: "drama" },
  { value: "High-Angle Vulnerable Shot", bn: "উপর থেকে অসহায়ত্ব বা বড় দৃশ্য", category: "drama" },
  { value: "Handheld Intimate", bn: "বাস্তবসম্মত ও আবেগঘন নড়াচড়া", category: "drama" },
  { value: "Rack Focus (Foreground to BG)", bn: "সামনের বস্তু থেকে দূরের চরিত্রে ফোকাস বদল", category: "drama" },
  { value: "Silhouette Backlit Wide", bn: "আলোর বিপরীতে নাটকীয় সিলুয়েট শট", category: "drama" },
];

export const VISUAL_CUE_PRESETS: { label: string; cue: string }[] = [
  { label: "Golden Hour Warm", cue: "warm golden hour sunlight, soft lens flare" },
  { label: "Soft Night Lamp", cue: "intimate warm night lamp glow, deep soft shadows" },
  { label: "Moonlight Cool", cue: "cool blue moonlight streaming through window" },
  { label: "Dramatic Rim Light", cue: "cinematic rim lighting separating subject from background" },
  { label: "Shallow DOF / Bokeh", cue: "shallow depth of field, creamy anamorphic bokeh" },
  { label: "35mm Film Look", cue: "35mm anamorphic cinema lens, subtle film grain, rich color grade" },
  { label: "Rain & Reflections", cue: "gentle rain streaks on glass, glossy wet reflections" },
  { label: "Intimate Close Framing", cue: "tight cinematic framing, expressive eyes, natural skin texture" },
  { label: "Moody High Contrast", cue: "chiaroscuro high-contrast moody cinematography" },
  { label: "City Skyline / Glass Towers", cue: "expansive city skyline, modern glass skyscrapers, atmospheric depth, distant traffic lights" },
  { label: "Corporate Office Exterior", cue: "sleek multi-story office building facade, reflective glass windows, bustling street foreground, natural daylight" },
  { label: "Wide Action Scale", cue: "epic wide-angle cinematic scale, dynamic background motion, dust and atmospheric haze, Hollywood blockbuster framing" },
  { label: "Street Neon Night", cue: "rain-slicked city street at night, glowing neon reflections, moving car headlights, volumetric mist" },
  { label: "Daylight Architectural", cue: "crisp architectural photography, natural sunlight casting sharp building shadows, clean blue sky" },
];


export type CharacterMotionCategory = "posture" | "movement" | "action" | "interaction";

export interface CharacterMotionPreset {
  value: string;
  bn: string;
  category: CharacterMotionCategory;
}

export const CHARACTER_MOTION_GROUPS: { id: CharacterMotionCategory; labelEn: string; labelBn: string }[] = [
  { id: "posture", labelEn: "Rest, Sitting & Posture", labelBn: "বসা, শোয়া ও ভঙ্গি" },
  { id: "movement", labelEn: "Walking & Movement", labelBn: "হাঁটা, দৌড়ানো ও নড়াচড়া" },
  { id: "action", labelEn: "Action, Combat & Stunts", labelBn: "অ্যাকশন, ফাইটিং ও স্টান্ট" },
  { id: "interaction", labelEn: "Emotion, Gesture & Interaction", labelBn: "অভিব্যক্তি, ভঙ্গি ও যোগাযোগ" },
];

export const CHARACTER_MOTION_PRESETS: CharacterMotionPreset[] = [
  // Rest, Sitting & Posture
  { value: "Standing Confident", bn: "আত্মবিশ্বাসের সাথে দাঁড়িয়ে থাকা", category: "posture" },
  { value: "Sitting Upright", bn: "সোজা হয়ে চেয়ারে/বিছানায় বসা", category: "posture" },
  { value: "Reclining on Couch / Sofa", bn: "কাউচে/সোফায় হেলান দিয়ে আরামে বসা", category: "posture" },
  { value: "Half-Lying on Bed", bn: "বেডের ওপর অর্ধেক শুয়ে/হেলান দিয়ে থাকা", category: "posture" },
  { value: "Sleeping Peacefully", bn: "শান্তভাবে ঘুমিয়ে থাকা", category: "posture" },
  { value: "Leaning Against Wall", bn: "দেওয়ালে হেলান দিয়ে দাঁড়িয়ে থাকা", category: "posture" },
  { value: "Looking Out Window", bn: "জানালার বাইরে তাকিয়ে ভাবা", category: "posture" },
  { value: "Checking Phone / Laptop", bn: "ফোন বা ল্যাপটপ ব্যবহার করা", category: "posture" },
  { value: "Drinking Coffee / Dining", bn: "কফি খাওয়া বা ডাইনিংয়ে খাওয়া", category: "posture" },
  { value: "Getting Up / Sitting Down", bn: "উঠে দাঁড়ানো বা বসে পড়া", category: "posture" },

  // Walking & Movement
  { value: "Casual Walking", bn: "স্বাভাবিকভাবে হেঁটে চলা", category: "movement" },
  { value: "Fast Stride / Hurrying", bn: "তাড়াহুড়ো করে দ্রুত হাঁটা", category: "movement" },
  { value: "Running / Sprinting", bn: "দ্রুত দৌড়ানো", category: "movement" },
  { value: "Jumping / Leaping", bn: "লাফ দেওয়া বা ঝাঁপিয়ে পড়া", category: "movement" },
  { value: "Climbing Stairs", bn: "সিঁড়ি বেয়ে ওঠা/নামা", category: "movement" },
  { value: "Entering Room / Doorway", bn: "দরজা দিয়ে ঘরে ঢোকা", category: "movement" },
  { value: "Turning Back to Look", bn: "পেছনে ঘুরে তাকানো", category: "movement" },
  { value: "Pacing Anxiously", bn: "অস্থির হয়ে এদিক-ওদিক হাঁটা", category: "movement" },

  // Action, Combat & Stunts
  { value: "Fighting / Punch & Block", bn: "লড়াই, ঘুষি বা প্রতিরোধ করা", category: "action" },
  { value: "Dodging / Rolling", bn: "আঘাত এড়িয়ে যাওয়া বা গড়িয়ে পড়া", category: "action" },
  { value: "Chasing / Pursuing", bn: "পিছু ধাওয়া করা", category: "action" },
  { value: "Falling / Stumbling", bn: "হোঁচট খেয়ে পড়ে যাওয়া", category: "action" },
  { value: "Lifting / Carrying Heavy", bn: "ভারী কিছু তোলা বা বহন করা", category: "action" },
  { value: "Driving / Steering Vehicle", bn: "গাড়ি/বাইক চালানো", category: "action" },
  { value: "Aiming / Taking Cover", bn: "লক্ষ্য স্থির করা বা আড়াল নেওয়া", category: "action" },

  // Emotion, Gesture & Interaction
  { value: "Talking with Hand Gestures", bn: "হাত নেড়ে কথা বলা", category: "interaction" },
  { value: "Arguing / Pointing", bn: "তর্ক করা বা আঙুল তুলে বলা", category: "interaction" },
  { value: "Whispering Close", bn: "কাছে এসে ফিসফিস করে বলা", category: "interaction" },
  { value: "Hugging / Embracing", bn: "জড়িয়ে ধরা / আলিঙ্গন", category: "interaction" },
  { value: "Holding Hands", bn: "হাত ধরে থাকা", category: "interaction" },
  { value: "Comforting / Touching Shoulder", bn: "কাঁধে হাত রেখে সান্ত্বনা দেওয়া", category: "interaction" },
  { value: "Laughing / Smiling Warmly", bn: "হাসা বা মিষ্টি মুচকি হাসি", category: "interaction" },
  { value: "Crying / Wiping Tears", bn: "কাঁদা বা চোখের জল মোছা", category: "interaction" },
  { value: "Shocked Step Back", bn: "চমকে পিছিয়ে যাওয়া", category: "interaction" },
  { value: "Thinking / Hand on Chin", bn: "থুতনিতে হাত দিয়ে গভীর চিন্তা", category: "interaction" },
  { value: "Nodding / Agreeing", bn: "মাথা নেড়ে সম্মতি দেওয়া", category: "interaction" },
];

export const EMOTION_TONE_PRESETS: string[] = [
  "Natural",
  "Whispered",
  "Shy / Soft",
  "Tense",
  "Emotional",
  "Romantic",
  "Angry / Urgent",
  "Confident",
  "Sarcastic",
  "Tearful",
  "Excited",
  "Mysterious",
  "Reflective",
  "Voiceover (V.O.)",
];

export const LOOK_OVERRIDE_PRESETS: { value: string; en: string; bn: string }[] = [
  { value: "Royal Banarasi silk saree, Kundan jewelry, sindoor & red bindi", en: "Royal Banarasi / Wedding Look", bn: "বেনারসি / বিয়ের লুক" },
  { value: "Champagne satin slip evening gown, diamond tennis necklace, heels", en: "Western Evening Gown & Diamonds", bn: "ওয়েস্টার্ন ইভনিং গাউন ও ডায়মন্ড" },
  { value: "Black peak-lapel tuxedo, bow tie, luxury Swiss watch", en: "Black Tuxedo / Red Carpet", bn: "ব্ল্যাক টাক্সিডো / পার্টি লুক" },
  { value: "Tailored charcoal blazer over white shirt, sharp corporate look", en: "Corporate / Office Look", bn: "কর্পোরেট / অফিস লুক" },
  { value: "Rain-drenched clothes, wet clinging hair, slightly smudged kajal", en: "Rain-Drenched / Wet Hair", bn: "বৃষ্টিভেজা পোশাক ও ভেজা চুল" },
  { value: "Disheveled hair, tired expressive eyes, loosened collar/pallu", en: "Exhausted / Emotional Disheveled", bn: "ক্লান্ত / এলোমেলো আবেগঘন লুক" },
  { value: "Dusty, slightly torn outfit with faint soot/battle scratches", en: "Action / Battle-Worn", bn: "অ্যাকশন / ধুলোমাখা ক্ষতচিহ্ন" },
  { value: "Draped silk robe loosely tied over shoulders (intimate home mood)", en: "Silk Robe / Relaxed Home", bn: "সিল্ক রোব / ঘরোয়া মুড" },
  { value: "Minimal / artistic draped silhouette — match script sensitivity", en: "Minimal / Artistic Script State", bn: "মিনিমাল / আর্টিস্টিক স্ক্রিপ্ট লুক" },
];

export interface StoryStudioViewProps {
  scenes: StoryScene[];
  onChangeScenes: (scenes: StoryScene[]) => void;
  audience: AudienceProfile;
  providers: ApiProviderConfig[];
  language: Language;
  currency: Currency;
  onLogSpend?: (providerId: string, description: string, units: number) => void;
  onUpdateProviderModel?: (providerId: string, model: string) => void;
  activeProjectPath?: string | null;
  shotDivisions?: ShotDivision[];
  onChangeShotDivisions?: (next: ShotDivision[]) => void;
}

