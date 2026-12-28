import React, { useState } from "react";
import {
  Users,
  MapPin,
  Package,
  GitBranch,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import {
  AudienceProfile,
  CharacterCard,
  EnvironmentCard,
  Language,
  PlotBeat,
  PlotBeatType,
  PropCard,
} from "../types/studio";

export interface ProductionBiblePanelProps {
  profile: AudienceProfile;
  language: Language;
  onChange: (next: AudienceProfile) => void;
}

type BibleTab = "characters" | "environments" | "props" | "plot";

const BEAT_META: Record<PlotBeatType, { labelEn: string; labelBn: string; cls: string }> = {
  beginning: { labelEn: "Beginning", labelBn: "শুরু (Beginning)", cls: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" },
  conflict: { labelEn: "Conflict", labelBn: "দ্বন্দ্ব (Conflict)", cls: "border-amber-500/40 bg-amber-500/10 text-amber-300" },
  twist: { labelEn: "Twist", labelBn: "মোড় (Twist)", cls: "border-cyan-500/40 bg-cyan-500/10 text-cyan-300" },
  climax: { labelEn: "Climax", labelBn: "ক্লাইম্যাক্স (Climax)", cls: "border-rose-500/40 bg-rose-500/10 text-rose-300" },
  ending: { labelEn: "Ending", labelBn: "শেষ (Ending)", cls: "border-indigo-500/40 bg-indigo-500/10 text-indigo-300" },
};

function ensureInitialBeats(profile: AudienceProfile): PlotBeat[] {
  if (Array.isArray(profile.plotBeats) && profile.plotBeats.length >= 2) {
    return profile.plotBeats;
  }
  const raw = (profile.plotFlow || "").trim();
  const segments = raw
    ? raw.split(/\s*(?:->|→)\s*/).map((s) => s.trim()).filter(Boolean)
    : [];
  if (segments.length >= 2) {
    return segments.map((seg, i) => {
      const type: PlotBeatType =
        i === 0
          ? "beginning"
          : i === segments.length - 1
          ? "ending"
          : /climax|ক্লাইম্যাক্স/i.test(seg)
          ? "climax"
          : /twist|মোড়/i.test(seg)
          ? "twist"
          : "conflict";
      return {
        id: `beat-init-${i}`,
        type,
        title: seg.split(":")[0]?.slice(0, 28) || BEAT_META[type].labelEn,
        summary: seg.includes(":") ? seg.split(":").slice(1).join(":").trim() : seg,
      };
    });
  }
  return [
    { id: "beat-beg", type: "beginning", title: "Beginning", summary: "" },
    { id: "beat-conf-1", type: "conflict", title: "Conflict 1", summary: "" },
    { id: "beat-end", type: "ending", title: "Ending", summary: "" },
  ];
}

const BACKUP_STORAGE_KEY = "afas_concept_backup_before_sample_v1";

function buildSampleBible(bn: boolean): Partial<AudienceProfile> {
  return {
    productName: bn ? "রাতের শেষ ট্রাম" : "The Midnight Tram",
    filmGenre: "Mystery Drama",
    storyLanguage: bn ? "bn" : "en",
    storyOverview: bn
      ? "গভীর বৃষ্টির রাতে কলকাতার পুরোনো ট্রাম ডিপোতে সাংবাদিক অর্জুন এমন একটি ছেঁড়া যাত্রী-তালিকা খুঁজে পায়, যেখানে আগামীকাল ঘটতে চলা ঘটনার ইঙ্গিত লেখা আছে। ইতিহাসের গবেষক মীরাকে সাথে নিয়ে তাকে ভোরের আগেই সত্যটা খুঁজে বের করতে হবে।"
      : "On a rainy midnight at an old Kolkata tram depot, journalist Arjun discovers a torn passenger manifest that hints at tomorrow's events. With archivist Mira, he must uncover the truth before dawn.",
    characterCount: 3,
    characterCards: [
      {
        id: "sample-char-1",
        name: bn ? "অর্জুন (Arjun)" : "Arjun",
        ageBuild: "29, lean, alert posture, light stubble",
        wardrobe: "dark olive rain jacket over white cotton shirt, worn leather satchel",
        personality: "curious, restless, empathetic investigative journalist",
        visualSignature: "vintage steel-rimmed glasses, wet tousled black hair",
      },
      {
        id: "sample-char-2",
        name: bn ? "মীরা (Mira)" : "Mira",
        ageBuild: "26, slim, composed, expressive dark eyes",
        wardrobe: "muted mustard handloom saree, dark indigo shawl",
        personality: "calm, sharp archivist who notices hidden details",
        visualSignature: "braided hair with a small silver hairpin, brass wristwatch",
      },
      {
        id: "sample-char-3",
        name: bn ? "সেনবাবু (Sen)" : "Sen",
        ageBuild: "64, slightly stooped, weathered kind face",
        wardrobe: "faded khaki tram-driver uniform, wool muffler",
        personality: "quiet retired driver guarding a decades-old secret",
        visualSignature: "silver mustache, chipped enamel pocket badge",
      },
    ],
    environmentCards: [
      {
        id: "sample-env-1",
        name: bn ? "পুরোনো ট্রাম ডিপো (Old Tram Depot)" : "Old Kolkata Tram Depot",
        timeOfDay: "Midnight (11:30 PM)",
        weatherMood: "Light monsoon rain, drifting mist",
        lightingDetails: "Warm amber sodium streetlamps reflecting off wet cobblestones, deep cyan shadows",
      },
      {
        id: "sample-env-2",
        name: bn ? "বইয়ের আর্কাইভ রুম (Heritage Archive)" : "Heritage Archive Room",
        timeOfDay: "Pre-dawn (3:45 AM)",
        weatherMood: "Quiet, dusty, still air",
        lightingDetails: "Single green-shaded banker lamp over wooden desk, tall shadowed bookshelves",
      },
    ],
    propCards: [
      {
        id: "sample-prop-1",
        name: bn ? "ছেঁড়া যাত্রী-তালিকা (Passenger Manifest)" : "Torn Passenger Manifest",
        materialColor: "yellowed archival paper, faded blue fountain ink",
        conditionEra: "1978 vintage, water-stained edges, folded twice",
        usedBy: bn ? "অর্জুন ও মীরা" : "Arjun & Mira",
      },
      {
        id: "sample-prop-2",
        name: bn ? "পিতলের লণ্ঠন (Brass Lantern)" : "Brass Lantern",
        materialColor: "aged brass metal, soot-smudged glass chimney",
        conditionEra: "well-used, warm flickering wick",
        usedBy: bn ? "সেনবাবু" : "Sen",
      },
      {
        id: "sample-prop-3",
        name: bn ? "পুরোনো পকেট ঘড়ি (Pocket Watch)" : "Vintage Pocket Watch",
        materialColor: "tarnished silver, cracked glass dial",
        conditionEra: "hands frozen at 11:42",
        usedBy: bn ? "অর্জুন" : "Arjun",
      },
    ],
    plotBeats: [
      {
        id: "sample-beat-beg",
        type: "beginning",
        title: bn ? "শুরু — ফাঁকা ট্রাম" : "Beginning — Empty Tram",
        summary: bn
          ? "বৃষ্টির রাতে শেষ ট্রামটা যাত্রী ছাড়াই ডিপোতে থামে; অর্জুন সিটের নিচে ছেঁড়া যাত্রী-তালিকাটা পায়।"
          : "During a monsoon night, the last tram rolls in empty; Arjun finds a torn manifest beneath the seat.",
      },
      {
        id: "sample-beat-c1",
        type: "conflict",
        title: bn ? "দ্বন্দ্ব ১ — অচেনা তারিখ" : "Conflict 1 — Tomorrow's Date",
        summary: bn
          ? "মীরার সাথে মিলিয়ে দেখা যায় তালিকার তারিখগুলো আগামীকালের—একটা নাম অর্জুনের নিজেরও!"
          : "Checking the ledger with Mira reveals the entries are dated tomorrow—including Arjun's own name.",
      },
      {
        id: "sample-beat-tw",
        type: "twist",
        title: bn ? "মোড় — সেনবাবুর লণ্ঠন" : "Twist — The Lantern Key",
        summary: bn
          ? "সেনবাবু স্বীকার করেন, ১৯৭৮ সালের হারিয়ে যাওয়া ট্রামের ঘড়িটাই এই তালিকার আসল সূত্র।"
          : "Sen admits the frozen 1978 pocket watch is the key connecting both timelines.",
      },
      {
        id: "sample-beat-cl",
        type: "climax",
        title: bn ? "ক্লাইম্যাক্স — ভোরের মুখোমুখি" : "Climax — Depot Standoff",
        summary: bn
          ? "ভোরের প্রথম ঘণ্টার ঠিক আগে ডিপোর গেটে অর্জুনকে ঠিক করতে হবে—সত্য প্রকাশ করবে নাকি নীরব থাকবে।"
          : "Moments before the dawn bell at the depot gate, Arjun must choose whether to expose the truth.",
      },
      {
        id: "sample-beat-end",
        type: "ending",
        title: bn ? "শেষ — ভোরের আলো" : "Ending — First Light",
        summary: bn
          ? "বৃষ্টি থেমে যায়। অর্জুন নোটবুকটা বন্ধ করে ভোরের শহরে সত্যটা ছড়িয়ে দেওয়ার সিদ্ধান্ত নেয়।"
          : "The rain clears as Arjun steps into dawn light, ready to publish the real story.",
      },
    ],
  };
}

export const ProductionBiblePanel: React.FC<ProductionBiblePanelProps> = ({
  profile,
  language,
  onChange,
}) => {
  const bn = language === "bn";
  const [tab, setTab] = useState<BibleTab>("characters");
  const [hasBackup, setHasBackup] = useState<boolean>(() => {
    try {
      return Boolean(window.localStorage.getItem(BACKUP_STORAGE_KEY));
    } catch {
      return false;
    }
  });
  const [sampleBanner, setSampleBanner] = useState<string | null>(null);

  const handleLoadSample = () => {
    try {
      window.localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(profile));
      setHasBackup(true);
    } catch {
      // Ignore storage quota issues
    }
    const sample = buildSampleBible(bn);
    const charSummary = (sample.characterCards || [])
      .map((c) => `${c.name} (${c.ageBuild}) — ${c.wardrobe}`)
      .join(", ");
    const envSummary = (sample.environmentCards || [])
      .map((e) => `${e.name} · ${e.timeOfDay}`)
      .join(" | ");
    const flowStr = (sample.plotBeats || [])
      .map((b) => `${b.title}: ${b.summary}`)
      .join(" -> ");
    onChange({
      ...profile,
      ...sample,
      charactersSummary: charSummary,
      environment: envSummary,
      plotFlow: flowStr,
      campaignGoal: sample.storyOverview || profile.campaignGoal,
    });
    setSampleBanner(
      bn
        ? "স্যাম্পল ডেটা লোড হয়েছে। আপনার আগের গল্প ব্যাকআপ রাখা হয়েছে — যেকোনো সময় 'আগের গল্প ফিরিয়ে আনুন' ক্লিক করুন।"
        : "Sample Production Bible loaded. Your previous story is backed up — click 'Restore My Story' anytime."
    );
  };

  const handleRestoreBackup = () => {
    try {
      const raw = window.localStorage.getItem(BACKUP_STORAGE_KEY);
      if (!raw) return;
      const restored = JSON.parse(raw) as AudienceProfile;
      onChange(restored);
      window.localStorage.removeItem(BACKUP_STORAGE_KEY);
      setHasBackup(false);
      setSampleBanner(
        bn
          ? "আপনার আগের গল্প ও ফিল্ম কনসেপ্ট সফলভাবে ফিরিয়ে আনা হয়েছে।"
          : "Your original Film Concept & story have been restored."
      );
      setTimeout(() => setSampleBanner(null), 3500);
    } catch {
      // Ignore malformed backup
    }
  };

  const characters = profile.characterCards || [];
  const environments = profile.environmentCards || [];
  const propsList = profile.propCards || [];
  const beats = ensureInitialBeats(profile);

  // Sync character cards back to charactersSummary so all studios stay aligned
  const updateCharacters = (next: CharacterCard[]) => {
    const summary = next
      .filter((c) => c.name.trim())
      .map((c) =>
        [
          c.name.trim(),
          c.ageBuild ? `(${c.ageBuild.trim()})` : "",
          c.wardrobe ? `— ${c.wardrobe.trim()}` : "",
        ]
          .filter(Boolean)
          .join(" ")
      )
      .join(", ");
    onChange({
      ...profile,
      characterCards: next,
      characterCount: Math.max(next.length, 1),
      charactersSummary: summary || profile.charactersSummary,
    });
  };

  const updateEnvironments = (next: EnvironmentCard[]) => {
    const envSummary = next
      .filter((e) => e.name.trim())
      .map((e) =>
        [e.name.trim(), e.timeOfDay, e.weatherMood].filter(Boolean).join(" · ")
      )
      .join(" | ");
    onChange({
      ...profile,
      environmentCards: next,
      environment: envSummary || profile.environment,
    });
  };

  const updateProps = (next: PropCard[]) => {
    onChange({ ...profile, propCards: next });
  };

  const updateBeats = (next: PlotBeat[]) => {
    const flowStr = next
      .map((b) => `${b.title || BEAT_META[b.type].labelEn}: ${b.summary}`.trim())
      .join(" -> ");
    onChange({
      ...profile,
      plotBeats: next,
      plotFlow: flowStr,
    });
  };

  const addMiddleBeat = (type: Exclude<PlotBeatType, "beginning" | "ending">) => {
    const endingIdx = beats.findIndex((b) => b.type === "ending");
    const countOfType = beats.filter((b) => b.type === type).length + 1;
    const newBeat: PlotBeat = {
      id: `beat-${type}-${Date.now()}`,
      type,
      title: `${BEAT_META[type].labelEn} ${countOfType}`,
      summary: "",
    };
    const next = [...beats];
    if (endingIdx >= 0) next.splice(endingIdx, 0, newBeat);
    else next.push(newBeat);
    updateBeats(next);
  };

  const moveMiddleBeat = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (idx <= 0 || idx >= beats.length - 1) return;
    if (target <= 0 || target >= beats.length - 1) return;
    const next = [...beats];
    const tmp = next[idx];
    next[idx] = next[target];
    next[target] = tmp;
    updateBeats(next);
  };

  return (
    <div className="space-y-4 rounded-2xl border border-teal-500/25 bg-slate-900/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-teal-300">
            {bn ? "প্রোডাকশন বাইবেল (ক্যারেক্টার · পরিবেশ · প্রপস · ডাইনামিক প্লট ফ্লো)" : "Production Bible (Characters · Environments · Hero Props · Plot Flow)"}
          </h3>
          <p className="text-[11px] text-slate-400">
            {bn
              ? "একবার এখানে ডিটেইল দিলে Image, Story, Video ও Book Publishers সব জায়গায় অটোমেটিক্যালি সিঙ্ক হবে এবং 01_concept/ ফোল্ডারে সেভ থাকবে।"
              : "Structured details auto-save to 01_concept/*.json and flow directly into Story Studio, Image Gen Studio & Book Publishers."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {bn ? "স্যাম্পল ডেটা লোড" : "Load Sample Bible"}
          </button>
          {hasBackup && (
            <button
              type="button"
              onClick={handleRestoreBackup}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {bn ? "আগের গল্প ফিরিয়ে আনুন" : "Restore My Story"}
            </button>
          )}
        </div>
      </div>

      {sampleBanner && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-200">
          {sampleBanner}
        </div>
      )}

      {/* Tab Bar */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-800 pb-2">
        {(
          [
            { id: "characters", icon: Users, label: bn ? `ক্যারেক্টার (${characters.length})` : `Characters (${characters.length})` },
            { id: "environments", icon: MapPin, label: bn ? `পরিবেশ / সেট (${environments.length})` : `Environments (${environments.length})` },
            { id: "props", icon: Package, label: bn ? `হিরো প্রপস (${propsList.length})` : `Hero Props (${propsList.length})` },
            { id: "plot", icon: GitBranch, label: bn ? `প্লট ফ্লো (${beats.length})` : `Plot Flow (${beats.length})` },
          ] as const
        ).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              tab === id
                ? "border-teal-500 bg-teal-500/20 text-teal-200"
                : "border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* 1. CHARACTERS BIBLE */}
      {tab === "characters" && (
        <div className="space-y-3">
          {characters.map((c, idx) => (
            <div key={c.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-teal-400">
                  {bn ? `ক্যারেক্টার #${idx + 1}` : `Character #${idx + 1}`}
                </span>
                <button
                  type="button"
                  onClick={() => updateCharacters(characters.filter((x) => x.id !== c.id))}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  type="text"
                  placeholder={bn ? "নাম (যেমন: অনন্যা)" : "Name (e.g. Ananya)"}
                  value={c.name}
                  onChange={(e) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "বয়স ও গড়ন (26, slim, expressive eyes)" : "Age & Build"}
                  value={c.ageBuild}
                  onChange={(e) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, ageBuild: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "পোশাক ও রঙ (mustard cotton saree)" : "Wardrobe & Colors"}
                  value={c.wardrobe}
                  onChange={(e) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, wardrobe: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder={bn ? "স্বভাব / অভিনয় স্টাইল" : "Personality & Acting Style"}
                  value={c.personality}
                  onChange={(e) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, personality: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "ভিজ্যুয়াল সিগনেচার (glasses, braided hair, scar...)" : "Visual Signature (for Image consistency)"}
                  value={c.visualSignature}
                  onChange={(e) =>
                    updateCharacters(characters.map((x) => (x.id === c.id ? { ...x, visualSignature: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateCharacters([
                ...characters,
                {
                  id: `char-${Date.now()}`,
                  name: "",
                  ageBuild: "",
                  wardrobe: "",
                  personality: "",
                  visualSignature: "",
                },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-500/15 px-3 py-1.5 text-xs font-semibold text-teal-300 hover:bg-teal-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            {bn ? "নতুন ক্যারেক্টার যোগ করুন" : "Add Character Card"}
          </button>
        </div>
      )}

      {/* 2. ENVIRONMENTS / LOCATIONS */}
      {tab === "environments" && (
        <div className="space-y-3">
          {environments.map((ev, idx) => (
            <div key={ev.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-cyan-400">
                  {bn ? `লোকেশন / সেট #${idx + 1}` : `Environment #${idx + 1}`}
                </span>
                <button
                  type="button"
                  onClick={() => updateEnvironments(environments.filter((x) => x.id !== ev.id))}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  placeholder={bn ? "লোকেশনের নাম" : "Location Name"}
                  value={ev.name}
                  onChange={(e) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, name: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "সময় (Night / Dusk / Dawn)" : "Time of Day"}
                  value={ev.timeOfDay}
                  onChange={(e) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, timeOfDay: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "আবহাওয়া ও মুড (Rain, Fog)" : "Weather / Mood"}
                  value={ev.weatherMood}
                  onChange={(e) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, weatherMood: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "লাইটিং ও আর্কিটেকচার" : "Lighting & Set Details"}
                  value={ev.lightingDetails}
                  onChange={(e) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, lightingDetails: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateEnvironments([
                ...environments,
                { id: `env-${Date.now()}`, name: "", timeOfDay: "", weatherMood: "", lightingDetails: "" },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            {bn ? "নতুন লোকেশন / সেট যোগ করুন" : "Add Environment Card"}
          </button>
        </div>
      )}

      {/* 3. HERO PROPS */}
      {tab === "props" && (
        <div className="space-y-3">
          {propsList.map((pr, idx) => (
            <div key={pr.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-400">
                  {bn ? `হিরো প্রপ #${idx + 1}` : `Hero Prop #${idx + 1}`}
                </span>
                <button
                  type="button"
                  onClick={() => updateProps(propsList.filter((x) => x.id !== pr.id))}
                  className="text-slate-500 hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  placeholder={bn ? "বস্তুর নাম (পিতলের প্রদীপ)" : "Prop Name (Brass Lamp)"}
                  value={pr.name}
                  onChange={(e) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, name: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "উপাদান ও রঙ" : "Material & Color"}
                  value={pr.materialColor}
                  onChange={(e) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, materialColor: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "অবস্থা / সময়কাল (vintage, worn)" : "Condition / Era"}
                  value={pr.conditionEra}
                  onChange={(e) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, conditionEra: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
                <input
                  type="text"
                  placeholder={bn ? "কোন চরিত্র ব্যবহার করে" : "Used By"}
                  value={pr.usedBy}
                  onChange={(e) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, usedBy: e.target.value } : x)))
                  }
                  className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              updateProps([
                ...propsList,
                { id: `prop-${Date.now()}`, name: "", materialColor: "", conditionEra: "", usedBy: "" },
              ])
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            <Plus className="h-3.5 w-3.5" />
            {bn ? "নতুন হিরো প্রপ যোগ করুন" : "Add Hero Prop"}
          </button>
        </div>
      )}

      {/* 4. DYNAMIC PLOT FLOW (Fixed Beginning -> multiple Conflict/Twist/Climax -> Fixed Ending) */}
      {tab === "plot" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => addMiddleBeat("conflict")}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <Plus className="h-3 w-3" /> {bn ? "+ Conflict" : "+ Conflict"}
            </button>
            <button
              type="button"
              onClick={() => addMiddleBeat("twist")}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <Plus className="h-3 w-3" /> {bn ? "+ Twist / মোড়" : "+ Twist"}
            </button>
            <button
              type="button"
              onClick={() => addMiddleBeat("climax")}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/20"
            >
              <Plus className="h-3 w-3" /> {bn ? "+ Climax" : "+ Climax"}
            </button>
          </div>

          <div className="space-y-2.5">
            {beats.map((b, idx) => {
              const isLockedEdge = idx === 0 || idx === beats.length - 1;
              const meta = BEAT_META[b.type];
              return (
                <div key={b.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.cls}`}>
                      {bn ? meta.labelBn : meta.labelEn}
                    </span>
                    {!isLockedEdge && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveMiddleBeat(idx, -1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          title="Move up"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMiddleBeat(idx, 1)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                          title="Move down"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateBeats(beats.filter((x) => x.id !== b.id))}
                          className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                          title="Delete beat"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={b.title}
                    onChange={(e) =>
                      updateBeats(beats.map((x) => (x.id === b.id ? { ...x, title: e.target.value } : x)))
                    }
                    placeholder={bn ? "বিটের শিরোনাম" : "Beat title"}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-semibold text-slate-100"
                  />
                  <textarea
                    rows={2}
                    value={b.summary}
                    onChange={(e) =>
                      updateBeats(beats.map((x) => (x.id === b.id ? { ...x, summary: e.target.value } : x)))
                    }
                    placeholder={bn ? "এই ধাপে কী ঘটছে বিস্তারিত লিখুন..." : "Describe what happens in this beat..."}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
