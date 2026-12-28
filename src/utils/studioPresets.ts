import { AspectRatio } from "../types/studio";

export interface ImageStylePreset {
  id: string;
  label: string;
  bnLabel: string;
  category: "cinema" | "animation" | "art" | "commercial" | "mood";
  promptSuffix: string;
  accentColor: string;
  samplePrompt: string;
}

export interface VideoStylePreset {
  id: string;
  label: string;
  bnLabel: string;
  aspectRatio: string;
  durationSec: number;
  resolution: string;
  promptSnippet: string;
}

export interface AudioStylePreset {
  id: string;
  kind: "voice" | "music" | "sfx";
  label: string;
  bnLabel: string;
  lang: "en" | "bn" | "hi" | "multi";
  durationSec: number;
  samplePrompt: string;
}

export const IMAGE_STYLE_PRESETS: ImageStylePreset[] = [
  {
    id: "photoreal_35mm",
    label: "35mm Cinema Photoreal",
    bnLabel: "৩৫মিমি সিনেমা রিয়েল",
    category: "cinema",
    promptSuffix: "35mm anamorphic film still, natural skin texture, shallow depth of field, subtle film grain, cinematic color grading",
    accentColor: "#14b8a6",
    samplePrompt: "Lead protagonist standing under neon monsoon rain on a quiet Kolkata street at dusk, reflective asphalt, dramatic rim light",
  },
  {
    id: "ghibli_anime",
    label: "2D Anime / Ghibli",
    bnLabel: "২ডি অ্যানিমে / জিবলি",
    category: "animation",
    promptSuffix: "hand-painted 2D anime frame, lush watercolor backgrounds, soft sunlit clouds, expressive character eyes, warm nostalgic palette",
    accentColor: "#10b981",
    samplePrompt: "Young dreamer sitting on a rooftop terrace overlooking misty green hills and drifting cumulus clouds at golden hour",
  },
  {
    id: "pixar_3d",
    label: "3D Animated / Pixar",
    bnLabel: "৩ডি অ্যানিমেটেড / পিক্সার",
    category: "animation",
    promptSuffix: "stylized 3D CGI render, subsurface skin scattering, expressive soft lighting, global illumination, Octane Render quality",
    accentColor: "#38bdf8",
    samplePrompt: "Cheerful young inventor holding a glowing holographic lantern inside a cozy cluttered workshop",
  },
  {
    id: "comic_ink",
    label: "Graphic Novel / Comic",
    bnLabel: "কমিক / গ্রাফিক নভেল",
    category: "art",
    promptSuffix: "bold comic book ink illustration, dynamic halftone shading, crisp black lineart, vibrant cel-shaded highlights",
    accentColor: "#f59e0b",
    samplePrompt: "Heroic detective leaping across rain-slicked rooftops framed by glowing city billboards, dramatic foreshortening",
  },
  {
    id: "cyberpunk_neon",
    label: "Cyberpunk Neon",
    bnLabel: "সাইবারপাঙ্ক নিয়ন",
    category: "cinema",
    promptSuffix: "cyberpunk sci-fi aesthetic, volumetric cyan and magenta neon haze, wet reflective streets, futuristic architecture, ultra detailed",
    accentColor: "#c084fc",
    samplePrompt: "Futuristic messenger wearing a glowing teal visor riding through a towering holographic night market",
  },
  {
    id: "period_drama",
    label: "Indian Period Drama",
    bnLabel: "ঐতিহাসিক / পিরিয়ড ড্রামা",
    category: "cinema",
    promptSuffix: "authentic heritage cinema still, rich silk textiles, warm brass oil-lamp lighting, ornate courtyard architecture, painterly realism",
    accentColor: "#d97706",
    samplePrompt: "Royal courtyard at twilight lit by hundreds of floating brass diyas, silk curtains swaying in warm breeze",
  },
  {
    id: "noir_bw",
    label: "Dark Noir B&W",
    bnLabel: "ডার্ক নয়ার সাদা-কালো",
    category: "mood",
    promptSuffix: "classic film noir monochrome black and white, deep chiaroscuro shadows, venetian blind light stripes, high contrast Leica M",
    accentColor: "#64748b",
    samplePrompt: "Silhouette of a lone stranger beneath a vintage streetlamp in thick midnight fog, dramatic long shadow",
  },
  {
    id: "vintage_1970s",
    label: "Vintage 1970s Kodachrome",
    bnLabel: "ভিন্টেজ ৭০-এর ফিল্ম",
    category: "cinema",
    promptSuffix: "1970s Kodachrome analog film look, warm faded highlights, soft halation, authentic retro wardrobe and props",
    accentColor: "#ea580c",
    samplePrompt: "Friends laughing beside a classic yellow ambassador cab parked outside a vintage coffee house in warm afternoon sun",
  },
  {
    id: "watercolor_story",
    label: "Watercolor Storybook",
    bnLabel: "জলরঙ স্টোরিবুক",
    category: "art",
    promptSuffix: "delicate hand-painted watercolor on cold-press cotton paper, soft pigment blooms, gentle ink outlines, whimsical atmosphere",
    accentColor: "#f472b6",
    samplePrompt: "Tiny wooden boat floating along a lantern-lit river surrounded by blooming lotus flowers under a crescent moon",
  },
  {
    id: "fantasy_concept",
    label: "Epic Fantasy Concept",
    bnLabel: "এপিক ফ্যান্টাসি আর্ট",
    category: "art",
    promptSuffix: "AAA movie concept art, majestic atmospheric scale, god rays, intricate armor and architecture, Unreal Engine 5 fidelity",
    accentColor: "#8b5cf6",
    samplePrompt: "Ancient floating citadel perched above swirling storm clouds, golden sunbeams piercing the horizon",
  },
  {
    id: "horror_gothic",
    label: "Atmospheric Horror",
    bnLabel: "হরর ও থ্রিলার মুড",
    category: "mood",
    promptSuffix: "eerie gothic horror cinematography, desaturated cold teal and rust tones, creeping mist, unsettling negative space, A24 mood",
    accentColor: "#ef4444",
    samplePrompt: "Abandoned Victorian mansion corridor at 3 AM, flickering candle casting twisted shadows down a dusty staircase",
  },
  {
    id: "oil_renaissance",
    label: "Classic Oil Painting",
    bnLabel: "ক্লাসিক অয়েল পেইন্টিং",
    category: "art",
    promptSuffix: "classical Renaissance oil on canvas, visible rich brushstrokes, dramatic Rembrandt lighting, deep warm umber shadows",
    accentColor: "#b45309",
    samplePrompt: "Timeless portrait of a wise storyteller seated by a window with warm golden shaft of sunlight illuminating the face",
  },
  {
    id: "isometric_diorama",
    label: "Isometric 3D Diorama",
    bnLabel: "আইসোমেট্রিক ৩ডি মিনি",
    category: "animation",
    promptSuffix: "cute miniature isometric 3D diorama, tilt-shift depth of field, soft studio clay lighting, ultra-crisp micro details",
    accentColor: "#06b6d4",
    samplePrompt: "Miniature bustling film studio inside a floating cube with tiny cameras, lighting rigs, and glowing editing monitors",
  },
  {
    id: "claymation",
    label: "Claymation Stop-Motion",
    bnLabel: "ক্লেমেশন স্টপ-মোশন",
    category: "animation",
    promptSuffix: "tactile handcrafted claymation stop-motion frame, subtle fingerprints on clay, miniature practical lighting, charming aesthetic",
    accentColor: "#f97316",
    samplePrompt: "Charming handmade clay mascot directing a tiny cardboard film set with a mini megaphone",
  },
  {
    id: "product_hero",
    label: "Minimal Product Commercial",
    bnLabel: "মিনিমাল প্রোডাক্ট অ্যাড",
    category: "commercial",
    promptSuffix: "ultra-clean luxury commercial product photography, studio softbox reflections, minimal geometric plinth, razor sharp macro detail",
    accentColor: "#0d9488",
    samplePrompt: "Sleek matte-black camera lens resting on dark wet slate with crisp teal and gold edge reflections",
  },
  {
    id: "fashion_editorial",
    label: "Fashion Editorial",
    bnLabel: "ফ্যাশন এডিটোরিয়াল",
    category: "commercial",
    promptSuffix: "high-fashion magazine editorial photography, bold sculptural posing, medium-format Hasselblad sharpness, dramatic studio key light",
    accentColor: "#ec4899",
    samplePrompt: "Confident model wearing modern handloom silk jacket against a clean warm sandstone backdrop in golden directional light",
  },
  {
    id: "retro_vaporwave",
    label: "Retro Vaporwave / 80s",
    bnLabel: "রেট্রো ৮০-এর ভাইব",
    category: "mood",
    promptSuffix: "1980s synthwave vaporwave aesthetic, glowing sunset grid, chrome reflections, pastel pink and electric cyan palette",
    accentColor: "#a855f7",
    samplePrompt: "Classic sports coupe cruising toward a giant striped neon sunset lined with silhouetted palm trees",
  },
  {
    id: "doc_handheld",
    label: "Documentary Natural Light",
    bnLabel: "ডকুমেন্টারি ন্যাচারাল",
    category: "cinema",
    promptSuffix: "candid documentary photography, natural window lighting, authentic unposed emotion, 50mm lens, organic textures",
    accentColor: "#22c55e",
    samplePrompt: "Artisan potter shaping wet clay on a spinning wheel inside a sunlit village courtyard filled with morning dust motes",
  },
];

export const VIDEO_STYLE_PRESETS: VideoStylePreset[] = [
  {
    id: "anamorphic_cinema",
    label: "Anamorphic 2.39:1 Cinema",
    bnLabel: "অ্যানামরফিক সিনেমা",
    aspectRatio: "2.39:1",
    durationSec: 5,
    resolution: "1080p",
    promptSnippet: "Anamorphic 2.39:1 widescreen cinema shot, horizontal blue lens flare, gentle dolly push-in, 24fps film motion blur, warm/teal grade",
  },
  {
    id: "slowmo_epic",
    label: "Epic 120fps Slow-Mo",
    bnLabel: "এপিক স্লো-মোশন",
    aspectRatio: "16:9",
    durationSec: 5,
    resolution: "1080p",
    promptSnippet: "Ultra-smooth 120fps slow motion capture, flying droplets and drifting dust catching golden backlight, heroic camera tilt-up",
  },
  {
    id: "fpv_drone",
    label: "FPV Drone Flythrough",
    bnLabel: "ড্রোন ফ্লাইথ্রু",
    aspectRatio: "16:9",
    durationSec: 6,
    resolution: "1080p",
    promptSnippet: "Dynamic continuous FPV drone flythrough sweeping low over mist-covered streets and rising dramatically between rooftops",
  },
  {
    id: "golden_tracking",
    label: "Golden Hour Tracking",
    bnLabel: "গোল্ডেন আওয়ার ট্র্যাকিং",
    aspectRatio: "16:9",
    durationSec: 5,
    resolution: "1080p",
    promptSnippet: "Smooth side-tracking gimbal shot following the subject walking along a sunlit boulevard during warm golden hour",
  },
  {
    id: "dolly_zoom",
    label: "Dolly Zoom (Vertigo)",
    bnLabel: "ডলি জুম থ্রিলার",
    aspectRatio: "16:9",
    durationSec: 4,
    resolution: "1080p",
    promptSnippet: "Dramatic Hitchcock dolly zoom on protagonist's stunned face as the background hallway stretches rapidly behind them",
  },
  {
    id: "steadicam_oneshot",
    label: "Steadicam One-Shot",
    bnLabel: "ওয়ান-শট স্টেডিক্যাম",
    aspectRatio: "16:9",
    durationSec: 8,
    resolution: "1080p",
    promptSnippet: "Unbroken steadicam long take weaving gracefully through a lively crowded cafe straight toward the main character at a corner table",
  },
  {
    id: "anime_sakuga",
    label: "Anime Action Sakuga",
    bnLabel: "অ্যানিমে অ্যাকশন",
    aspectRatio: "16:9",
    durationSec: 5,
    resolution: "1080p",
    promptSnippet: "High-energy 2D anime sakuga sequence, dramatic speed lines, fluid hair and cloak physics, glowing energy sparks",
  },
  {
    id: "noir_rain",
    label: "Noir Rain Night",
    bnLabel: "নয়ার বৃষ্টির রাত",
    aspectRatio: "16:9",
    durationSec: 5,
    resolution: "1080p",
    promptSnippet: "Moody night rain scene, neon reflections rippling on wet cobblestones, slow atmospheric pan past a shadowed doorway",
  },
  {
    id: "reels_hook",
    label: "Fast 9:16 Reels Hook",
    bnLabel: "ফাস্ট রিলস হুক (9:16)",
    aspectRatio: "9:16",
    durationSec: 4,
    resolution: "1080p",
    promptSnippet: "Energetic vertical 9:16 whip-pan reveal with bold subject framing, vibrant lighting, crisp modern social film pacing",
  },
  {
    id: "macro_commercial",
    label: "Macro Liquid Commercial",
    bnLabel: "ম্যাক্রো অ্যাড শট",
    aspectRatio: "16:9",
    durationSec: 4,
    resolution: "4K",
    promptSnippet: "Ultra-sharp macro tabletop commercial shot, silky liquid splash curving around product in slow motion, crisp dark studio lighting",
  },
  {
    id: "timelapse_city",
    label: "City Day-to-Night Lapse",
    bnLabel: "টাইম-ল্যাপস শহর",
    aspectRatio: "16:9",
    durationSec: 6,
    resolution: "4K",
    promptSnippet: "Hyper-smooth holy-grail timelapse transitioning from golden sunset to glowing city traffic light trails under deep twilight sky",
  },
  {
    id: "handheld_doc",
    label: "Handheld Documentary",
    bnLabel: "হ্যান্ডহেল্ড ডকুমেন্টারি",
    aspectRatio: "16:9",
    durationSec: 6,
    resolution: "1080p",
    promptSnippet: "Intimate handheld natural-light documentary camera with subtle organic breathing motion, authentic candid emotion",
  },
];

export const AUDIO_STYLE_PRESETS: AudioStylePreset[] = [
  // Voice / Dialogue
  {
    id: "voice_bn_narrator",
    kind: "voice",
    label: "Warm Bengali Narrator",
    bnLabel: "আবেগপূর্ণ বাংলা ন্যারেটর",
    lang: "bn",
    durationSec: 12,
    samplePrompt: "গভীর রাতের নিস্তব্ধতায়, শহরের প্রতিটি আলো যেন এক নতুন গল্প বলার জন্য অপেক্ষা করছিল...",
  },
  {
    id: "voice_hi_hero",
    kind: "voice",
    label: "Dramatic Hindi Hero",
    bnLabel: "ড্রামাটিক হিন্দি হিরো",
    lang: "hi",
    durationSec: 10,
    samplePrompt: "जब अंधेरा सबसे गहरा होता है, तभी असली कहानी की शुरुआत होती है। हम पीछे नहीं हटेंगे।",
  },
  {
    id: "voice_trailer_deep",
    kind: "voice",
    label: "Deep Cinema Trailer",
    bnLabel: "ডিপ সিনেমা ট্রেলার ভয়েস",
    lang: "en",
    durationSec: 10,
    samplePrompt: "In a world chasing shadows, one filmmaker dared to turn silence into a symphony.",
  },
  {
    id: "voice_doc_calm",
    kind: "voice",
    label: "Calm Documentary Voice",
    bnLabel: "শান্ত ডকুমেন্টারি কণ্ঠ",
    lang: "en",
    durationSec: 15,
    samplePrompt: "Before dawn breaks over the river, the craftsmen have already lit their first lamps.",
  },
  {
    id: "voice_comic_kid",
    kind: "voice",
    label: "Playful Cartoon Lead",
    bnLabel: "কার্টুন / কমিক ক্যারেক্টার",
    lang: "bn",
    durationSec: 8,
    samplePrompt: "আরে! তুমি ভাবছো এটা অসম্ভব? চলো, একসাথে শুরু করেই দেখি না!",
  },
  {
    id: "voice_ad_host",
    kind: "voice",
    label: "Energetic Ad Host",
    bnLabel: "এনার্জেটিক অ্যাড ভয়েস",
    lang: "multi",
    durationSec: 12,
    samplePrompt: "আপনার আইডিয়াকে এখন সিনেমায় বদলে ফেলুন — fast, smart, and studio-ready!",
  },

  // Music / BGM
  {
    id: "music_orchestral_epic",
    kind: "music",
    label: "Epic Orchestral Rise",
    bnLabel: "এপিক অর্কেস্ট্রাল স্কোর",
    lang: "en",
    durationSec: 30,
    samplePrompt: "Sweeping cinematic orchestral strings, deep taiko drums, heroic brass swell building toward emotional climax, 92 BPM",
  },
  {
    id: "music_indian_flute",
    kind: "music",
    label: "Nostalgic Bansuri & Strings",
    bnLabel: "বাংলা বাঁশি ও স্ট্রিংস",
    lang: "bn",
    durationSec: 30,
    samplePrompt: "Soulful Indian bansuri flute melody layered over soft ambient strings and gentle tabla pulse, warm evening nostalgia, 78 BPM",
  },
  {
    id: "music_dark_synth",
    kind: "music",
    label: "Dark Thriller Synth",
    bnLabel: "থ্রিলার ডার্ক সিন্থ",
    lang: "en",
    durationSec: 25,
    samplePrompt: "Minimalist analog bass pulse, eerie metallic textures, subtle ticking clock tension for suspense thriller scene, 108 BPM",
  },
  {
    id: "music_acoustic_warm",
    kind: "music",
    label: "Warm Acoustic Piano",
    bnLabel: "নরম অ্যাকুস্টিক পিয়ানো",
    lang: "en",
    durationSec: 30,
    samplePrompt: "Intimate felt piano chords with soft acoustic guitar fingerpicking, heartwarming emotional ending theme, 74 BPM",
  },
  {
    id: "music_lofi_chill",
    kind: "music",
    label: "Lo-Fi Rain Study Beat",
    bnLabel: "লো-ফাই চিল বিট",
    lang: "en",
    durationSec: 30,
    samplePrompt: "Warm dusty lo-fi hip-hop beat with soft Rhodes electric piano and gentle vinyl crackle, relaxed cafe vibe, 82 BPM",
  },

  // SFX
  {
    id: "sfx_monsoon_rain",
    kind: "sfx",
    label: "Heavy Monsoon & Thunder",
    bnLabel: "বর্ষার বৃষ্টি ও বাজ",
    lang: "en",
    durationSec: 15,
    samplePrompt: "Heavy tropical monsoon rain pattering on tin roof with distant rolling thunder and wet street splashes",
  },
  {
    id: "sfx_kolkata_street",
    kind: "sfx",
    label: "City Morning Ambience",
    bnLabel: "শহরের সকালের পরিবেশ",
    lang: "bn",
    durationSec: 15,
    samplePrompt: "Subtle South Asian morning street ambience, distant tram bell, birds chirping, soft footsteps and muted tea-stall chatter",
  },
  {
    id: "sfx_cinema_boom",
    kind: "sfx",
    label: "Trailer Whoosh & Boom",
    bnLabel: "সিনেমা হুইশ ও বুম",
    lang: "en",
    durationSec: 6,
    samplePrompt: "Sharp metallic riser whoosh slamming into a deep sub-bass cinema trailer impact boom with trailing reverb",
  },
  {
    id: "sfx_heartbeat",
    kind: "sfx",
    label: "Tension Heartbeat",
    bnLabel: "টেনশন হার্টবিট",
    lang: "en",
    durationSec: 10,
    samplePrompt: "Slow muffled low-frequency heartbeat accelerating slightly in a quiet suspenseful dark room",
  },
];

export const DEFAULT_ASPECT_FOR_STYLE: Record<string, AspectRatio> = {
  reels_hook: "9:16",
  product_hero: "1:1",
  fashion_editorial: "4:5",
};
