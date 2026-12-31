import { confirmOverwrite } from "../../utils/contentGuard";
import React from "react";
import { ArrowDown, ArrowUp, Plus, Sparkles, Trash2 } from "lucide-react";
import { EnvironmentCard, PlotBeat, PlotBeatType, PropCard } from "../../types/studio";
import {
  BEAT_META,
  PresetGroup,
  ENV_LIGHTING_SET_GROUPS,
  ENV_TIME_GROUPS,
  ENV_WEATHER_MOOD_GROUPS,
  PLOT_BEAT_SUGGESTIONS,
  PROP_CONDITION_GROUPS,
  PROP_MATERIAL_GROUPS,
} from "./biblePresets";
import { ComboPresetField } from "./ComboPresetField";

export interface BibleSecondaryTabsProps {
  tab: "environments" | "props" | "plot";
  bn: boolean;
  environments: EnvironmentCard[];
  propsList: PropCard[];
  beats: PlotBeat[];
  moveItem: <T>(arr: T[], idx: number, delta: -1 | 1) => T[];
  updateEnvironments: (next: EnvironmentCard[]) => void;
  updateProps: (next: PropCard[]) => void;
  updateBeats: (next: PlotBeat[]) => void;
  charNameGroups?: PresetGroup[];
  addMiddleBeat: (type: Exclude<PlotBeatType, "beginning" | "ending">) => void;
  moveMiddleBeat: (idx: number, dir: -1 | 1) => void;
}

export const BibleSecondaryTabs: React.FC<BibleSecondaryTabsProps> = ({
  tab,
  bn,
  environments,
  propsList,
  beats,
  moveItem,
  updateEnvironments,
  updateProps,
  updateBeats,
  charNameGroups = [],
  addMiddleBeat,
  moveMiddleBeat,
}) => {
  return (
    <>
      {tab === "environments" && (
        <div className="space-y-3">
          {environments.map((ev, idx) => (
            <div key={ev.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-cyan-400">
                  {bn ? `লোকেশন / সেট #${idx + 1}` : `Environment #${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => updateEnvironments(moveItem(environments, idx, -1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-cyan-300 disabled:opacity-25"
                    title={bn ? "উপরে নিন" : "Move up"}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === environments.length - 1}
                    onClick={() => updateEnvironments(moveItem(environments, idx, 1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-cyan-300 disabled:opacity-25"
                    title={bn ? "নিচে নিন" : "Move down"}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmOverwrite(true, {
                        language: bn ? "bn" : "en",
                        bnLabel: `লোকেশন #${idx + 1}${ev.name ? ` (${ev.name})` : ""}`,
                        enLabel: `Environment #${idx + 1}${ev.name ? ` (${ev.name})` : ""}`,
                        danger: true,
                      });
                      if (ok) updateEnvironments(environments.filter((x) => x.id !== ev.id));
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title={bn ? "ডিলিট করুন" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                  <input
                    type="text"
                    placeholder={bn ? "লোকেশনের নাম" : "Location Name"}
                    value={ev.name}
                    onChange={(e) =>
                      updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <ComboPresetField
                  value={ev.timeOfDay}
                  onChange={(val) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, timeOfDay: val } : x)))
                  }
                  placeholder={bn ? "সময় (Night / Dusk / Dawn)" : "Time of Day"}
                  selectLabel={bn ? "সময় বেছে নিন..." : "Pick Time of Day..."}
                  groups={ENV_TIME_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={ev.weatherMood}
                  onChange={(val) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, weatherMood: val } : x)))
                  }
                  placeholder={bn ? "আবহাওয়া ও মুড" : "Weather / Mood"}
                  selectLabel={bn ? "আবহাওয়া / মুড বেছে নিন..." : "Pick Weather / Mood..."}
                  groups={ENV_WEATHER_MOOD_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={ev.lightingDetails}
                  onChange={(val) =>
                    updateEnvironments(environments.map((x) => (x.id === ev.id ? { ...x, lightingDetails: val } : x)))
                  }
                  placeholder={bn ? "লাইটিং ও সেট ডিটেইলস" : "Lighting & Set Details"}
                  selectLabel={bn ? "লাইটিং ও সেট বেছে নিন..." : "Pick Lighting & Set..."}
                  groups={ENV_LIGHTING_SET_GROUPS}
                  bn={bn}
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

      {tab === "props" && (
        <div className="space-y-3">
          {propsList.map((pr, idx) => (
            <div key={pr.id} className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-amber-400">
                  {bn ? `হিরো প্রপ #${idx + 1}` : `Hero Prop #${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => updateProps(moveItem(propsList, idx, -1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-25"
                    title={bn ? "উপরে নিন" : "Move up"}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === propsList.length - 1}
                    onClick={() => updateProps(moveItem(propsList, idx, 1))}
                    className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-amber-300 disabled:opacity-25"
                    title={bn ? "নিচে নিন" : "Move down"}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmOverwrite(true, {
                        language: bn ? "bn" : "en",
                        bnLabel: `হিরো প্রপ #${idx + 1}${pr.name ? ` (${pr.name})` : ""}`,
                        enLabel: `Hero Prop #${idx + 1}${pr.name ? ` (${pr.name})` : ""}`,
                        danger: true,
                      });
                      if (ok) updateProps(propsList.filter((x) => x.id !== pr.id));
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
                    title={bn ? "ডিলিট করুন" : "Delete"}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0">
                  <input
                    type="text"
                    placeholder={bn ? "বস্তুর নাম (পিতলের প্রদীপ)" : "Prop Name (Brass Lamp)"}
                    value={pr.name}
                    onChange={(e) =>
                      updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <ComboPresetField
                  value={pr.materialColor}
                  onChange={(val) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, materialColor: val } : x)))
                  }
                  placeholder={bn ? "উপাদান ও রঙ" : "Material & Color"}
                  selectLabel={bn ? "উপাদান / রঙ বেছে নিন..." : "Pick Material & Color..."}
                  groups={PROP_MATERIAL_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={pr.conditionEra}
                  onChange={(val) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, conditionEra: val } : x)))
                  }
                  placeholder={bn ? "অবস্থা / সময়কাল" : "Condition / Era"}
                  selectLabel={bn ? "অবস্থা / সময়কাল বেছে নিন..." : "Pick Condition / Era..."}
                  groups={PROP_CONDITION_GROUPS}
                  bn={bn}
                />
                <ComboPresetField
                  value={pr.usedBy}
                  onChange={(val) =>
                    updateProps(propsList.map((x) => (x.id === pr.id ? { ...x, usedBy: val } : x)))
                  }
                  placeholder={bn ? "কোন চরিত্র ব্যবহার করে" : "Used By"}
                  selectLabel={bn ? "ব্যবহারকারী বেছে নিন..." : "Pick Used By..."}
                  groups={charNameGroups}
                  bn={bn}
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
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${meta.cls}`}>
                        {bn ? meta.labelBn : meta.labelEn}
                      </span>
                      <select
                        value=""
                        onChange={(e) => {
                          const i = Number(e.target.value);
                          const chosen = PLOT_BEAT_SUGGESTIONS[i];
                          if (!chosen) return;
                          updateBeats(
                            beats.map((x) =>
                              x.id === b.id
                                ? { ...x, title: chosen.title, summary: chosen.summary }
                                : x
                            )
                          );
                        }}
                        className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10.5px] text-slate-300 focus:border-teal-500 focus:outline-none"
                      >
                        <option value="">{bn ? "প্লট বিট সাজেশন..." : "Pick Beat Idea..."}</option>
                        {PLOT_BEAT_SUGGESTIONS.map((s, si) => (
                          <option key={si} value={si}>
                            {bn ? s.labelBn : s.labelEn}
                          </option>
                        ))}
                      </select>
                    </div>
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

    </>
  );
};
