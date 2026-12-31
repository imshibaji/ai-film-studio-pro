import React from "react";
import { Plus, Trash2, Sparkles, Loader2, MessageSquare, Copy, ChevronRight, ChevronDown, ArrowUp, ArrowDown } from "lucide-react";
import { CAMERA_MOVE_GROUPS, CAMERA_MOVE_PRESETS, VISUAL_CUE_PRESETS } from "./storyStudioPresets";
import { t } from "../../utils/i18n";
import { confirmOverwrite } from "../../utils/contentGuard";
import { sortScenesByParentGroup } from "../../utils/storyboard";
import { BufferedInput, BufferedTextarea } from "../common/BufferedField";

export const StoryStudioGroupBody: React.FC<any> = React.memo(({
  activeSceneId,
  addDialogue,
  addSceneAfter,
  aiShotBusyId,
  audience,
  autoCalcShotDuration,
  bibleAttachOptions,
  bibleCharacterLookOptions,
  cardRefs,
  collapsedShotIds,
  defaultDialogueLang,
  formatShotLabel,
  group,
  handleQuickAiShotAction,
  isCollapsed,
  language,
  moveDialogue,
  moveSceneByDelta,
  removeDialogue,
  removeScene,
  scenes,
  setActiveSceneId,
  shotLabelMap,
  toggleShotCollapsed,
  updateDialogue,
  updateScene,
}) => {
  return (
    <>
                  {/* Group Body */}
                  {!isCollapsed && (
                    <div className="space-y-3 p-3">
                      {group.items.map(({ scene, idx }: any, localIdx: number) => {
                        const localShotNum = shotLabelMap[scene.id]?.localShotNum ?? localIdx + 1;
                        const isActive = activeSceneId === scene.id;
                        const isAiBusy = aiShotBusyId === scene.id;
                        const isShotCollapsed = Boolean(collapsedShotIds[scene.id]);
                        return (
                          <div
                            key={scene.id}
                            ref={(el) => {
                              cardRefs.current[scene.id] = el;
                            }}
                            onClick={() => setActiveSceneId(scene.id)}
                            onFocusCapture={(e) => {
                              const target = e.target as HTMLElement | null;
                              if (target && target.closest('[data-collapse-toggle="true"]')) return;
                              setActiveSceneId(scene.id);
                            }}
                            className={`rounded-2xl border p-4 transition-colors duration-150 ${
                              isActive
                                ? "border-teal-400/90 bg-slate-900/95 ring-2 ring-teal-500/35 shadow-lg shadow-teal-950/40"
                                : "border-slate-800 bg-slate-900/60 hover:border-slate-700"
                            }`}
                          >
                            {/* Shot Header — Clean, zero overflow */}
                            <div className={`${isShotCollapsed ? "" : "mb-3"} flex flex-wrap items-center justify-between gap-2`}>
                              <div className="flex min-w-0 flex-1 items-center gap-2">
                                <button
                                  type="button"
                                  data-collapse-toggle="true"
                                  aria-expanded={!isShotCollapsed}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleShotCollapsed(scene.id);
                                  }}
                                  className="flex h-7 w-6 shrink-0 cursor-pointer select-none items-center justify-center rounded-md text-slate-400 hover:bg-slate-800 hover:text-teal-300"
                                  title={
                                    isShotCollapsed
                                      ? language === "bn" ? "শট খুলুন" : "Expand shot"
                                      : language === "bn" ? "শট ছোট করুন" : "Collapse shot"
                                  }
                                >
                                  {isShotCollapsed ? (
                                    <ChevronRight className="h-4 w-4" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4" />
                                  )}
                                </button>
                                <span
                                  title={`Scene ${group.key > 0 ? group.key : 1} · Shot ${localShotNum} (ID #${scene.sceneNumber})`}
                                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                                    isActive
                                      ? "bg-teal-500 text-slate-950"
                                      : "bg-teal-500/15 text-teal-300"
                                  }`}
                                >
                                  {localShotNum}
                                </span>
                                {isActive && (
                                  <span className="shrink-0 rounded bg-teal-500/20 px-1.5 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wider text-teal-300">
                                    {language === "bn" ? "অ্যাক্টিভ" : "ACTIVE"}
                                  </span>
                                )}
                                <BufferedInput
                                  type="text"
                                  value={scene.title}
                                  onCommit={(val) =>
                                    updateScene(scene.id, { title: val })
                                  }
                                  className="min-w-[120px] flex-1 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-slate-100 hover:border-slate-700 focus:border-teal-500 focus:bg-slate-950 focus:outline-none"
                                />
                              </div>

                              <div className="flex shrink-0 flex-nowrap items-center gap-1.5">
                                <div className="inline-flex items-center rounded-lg border border-slate-800 bg-slate-950/90 p-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveSceneByDelta(scene.id, -1);
                                    }}
                                    className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                    title={language === "bn" ? "শট উপরে নিন" : "Move shot up"}
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === scenes.length - 1}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      moveSceneByDelta(scene.id, 1);
                                    }}
                                    className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                    title={language === "bn" ? "শট নিচে নিন" : "Move shot down"}
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    addSceneAfter(scene.id);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/10 px-2 py-1 text-[10.5px] font-semibold text-teal-200 hover:bg-teal-500/20"
                                  title={
                                    language === "bn"
                                      ? "এই শটের ঠিক পরেই নতুন শট যোগ করুন"
                                      : "Insert new shot right after this shot"
                                  }
                                >
                                  <Plus className="h-3 w-3" />
                                  <span className="hidden sm:inline">
                                    {language === "bn" ? "পরে" : "After"}
                                  </span>
                                </button>
                                <span className="ml-0.5 text-[11px] text-slate-400">Dur:</span>
                                <input
                                  type="number"
                                  min={2}
                                  max={120}
                                  value={scene.durationSec}
                                  onChange={(e) =>
                                    updateScene(scene.id, {
                                      durationSec: Math.max(2, Number(e.target.value) || 5),
                                    })
                                  }
                                  className="w-12 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-center text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void removeScene(scene.id);
                                  }}
                                  className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                                  title={language === "bn" ? "শট ডিলিট করুন" : "Delete shot"}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>

                            {!isShotCollapsed && (
                              <>
                            {/* Row 0: Short Shot Details (Primary Story Anchor) + One-Click AI Fill All */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <label className="text-xs font-medium text-teal-300">
                                  {language === "bn"
                                    ? "Short Shot Details (শটের সংক্ষিপ্ত বিবরণ)"
                                    : "Short Shot Details (What happens in this shot)"}
                                </label>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const ordered = sortScenesByParentGroup(scenes);
                                      const curPos = ordered.findIndex((s) => s.id === scene.id);
                                      const prev = curPos > 0 ? ordered[curPos - 1] : undefined;
                                      if (!prev) return;
                                      const hasExisting = Boolean(
                                        (scene.location || "").trim() ||
                                        (scene.lookOverride || "").trim() ||
                                        (scene.characterMotion || "").trim()
                                      );
                                      if (hasExisting) {
                                        const ok = await confirmOverwrite(true, {
                                          language,
                                          bnLabel: `${formatShotLabel(scene)}-এর বর্তমান Location / Look / Motion`,
                                          enLabel: `existing Location / Look / Motion in ${formatShotLabel(scene)}`,
                                          bnHint: "আগের শট থেকে কপি করে রিপ্লেস করা হবে (Undo দিয়ে ফেরানো যাবে)।",
                                          enHint: "Will overwrite from the previous shot (you can Undo anytime).",
                                        });
                                        if (!ok) return;
                                      }
                                      const mergedKeywords = Array.from(
                                        new Set([...(scene.attachedKeywords || []), ...(prev.attachedKeywords || [])])
                                      );
                                      updateScene(scene.id, {
                                        location: prev.location || scene.location,
                                        lookOverride: prev.lookOverride || scene.lookOverride,
                                        characterMotion: prev.characterMotion || scene.characterMotion,
                                        attachedKeywords: mergedKeywords.length > 0 ? mergedKeywords : undefined,
                                      });
                                    }}
                                    disabled={sortScenesByParentGroup(scenes).findIndex((s) => s.id === scene.id) <= 0}
                                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-600/80 bg-slate-800/80 px-2 py-0.5 text-[10.5px] font-semibold text-slate-200 transition hover:border-teal-400/60 hover:text-teal-200 disabled:cursor-not-allowed disabled:opacity-40"
                                    title={
                                      language === "bn"
                                        ? "আগের শট থেকে Location, Look, Motion ও Attached Props/Keywords কপি করুন"
                                        : "Copy Location, Look, Motion & attached Props/Keywords from the previous shot"
                                    }
                                  >
                                    {language === "bn" ? "⏮ আগের শট" : "⏮ Copy Prev"}
                                  </button>
                                <button
                                  type="button"
                                  disabled={aiShotBusyId === scene.id}
                                  onClick={() => void handleQuickAiShotAction(scene, "fill_all")}
                                  className="inline-flex min-w-[84px] shrink-0 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-md border border-teal-400/60 bg-teal-500/25 px-2.5 py-0.5 text-[10.5px] font-bold text-teal-100 hover:bg-teal-500/35 disabled:cursor-wait disabled:border-amber-400/70 disabled:bg-amber-500/25 disabled:text-amber-100 disabled:opacity-100"
                                  title={
                                    language === "bn"
                                      ? "টাইটেল, শট ডিটেইলস ও ডায়লগ দেখে লোকেশন, ক্যামেরা, মোশন, লুক ও ভিজ্যুয়াল প্রম্পট এক ক্লিকে তৈরি করুন"
                                      : "One-click AI: fill Location, Camera, Motion, Look & Visual Prompt from Title, Short Details & Dialogue"
                                  }
                                >
                                  {aiShotBusyId === scene.id ? (
                                    <span key="top-busy" className="inline-flex items-center gap-1.5">
                                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-amber-300" />
                                      <span>{language === "bn" ? "কাজ চলছে..." : "Working..."}</span>
                                    </span>
                                  ) : (
                                    <span key="top-idle" className="inline-flex items-center gap-1">
                                      <Sparkles className="h-3 w-3 shrink-0" />
                                      <span>{language === "bn" ? "সব পূরণ (AI)" : "AI Fill All"}</span>
                                    </span>
                                  )}
                                </button>
                                </div>
                              </div>
                              <BufferedTextarea
                                rows={2}
                                value={scene.shotDetails || ""}
                                onCommit={(val) =>
                                  updateScene(scene.id, { shotDetails: val })
                                }
                                placeholder={
                                  language === "bn"
                                    ? "এই শটে কী ঘটবে তার সংক্ষিপ্ত বিবরণ লিখুন (বাংলা/ইংরেজি/যে কোনো ভাষায়)..."
                                    : "Briefly describe what happens in this shot (any language)..."
                                }
                                className="w-full min-w-0 rounded-lg border border-teal-500/35 bg-slate-950 px-3 py-1.5 text-xs leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                              />
                            </div>
                            {/* Row 1: Location | Compact AI Quick Actions */}
                            <div className="grid gap-3 sm:grid-cols-12">
                              <div className="min-w-0 sm:col-span-7">
                                <label className="mb-1 block text-xs text-slate-400">
                                  {language === "bn" ? "Location (লোকেশন)" : "Location"}
                                </label>
                                <BufferedInput
                                  type="text"
                                  list="ss-env-list"
                                  value={scene.location}
                                  onCommit={(val) =>
                                    updateScene(scene.id, { location: val })
                                  }
                                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                                />
                              </div>
                              <div className="min-w-0 sm:col-span-5">
                                <label className="mb-1 block text-xs text-slate-400">
                                  {language === "bn" ? "AI কুইক অ্যাকশন" : "AI Quick Action"}
                                </label>
                                <select
                                  value=""
                                  disabled={isAiBusy}
                                  onChange={(e) => {
                                    const val = e.target.value as
                                      | ""
                                      | "fill_all"
                                      | "suggest_title"
                                      | "suggest_location"
                                      | "suggest_camera"
                                      | "suggest_motion"
                                      | "suggest_look"
                                      | "polish_visual"
                                      | "polish_dialogue"
                                      | "suggest_duration"
                                      | "split_shot";
                                    if (!val) return;
                                    e.target.value = "";
                                    void handleQuickAiShotAction(scene, val);
                                  }}
                                  className="w-full min-w-0 rounded-lg border border-purple-500/40 bg-purple-500/15 px-2.5 py-2 text-xs font-semibold text-purple-200 focus:border-purple-400 focus:outline-none disabled:opacity-50"
                                  title={language === "bn" ? "কুইক AI অ্যাকশন" : "Quick AI Action"}
                                >
                                  <option value="">{isAiBusy ? "AI Working..." : "✨ AI Assistant..."}</option>
                                  <option value="fill_all">
                                    {language === "bn" ? "⚡ 0. সব ফিল্ড পূরণ (AI)" : "⚡ 0. Fill All Fields (AI)"}
                                  </option>
                                  <option value="suggest_title">
                                    {language === "bn" ? "১. Shot Title (AI)" : "1. Shot Title (AI)"}
                                  </option>
                                  <option value="suggest_location">
                                    {language === "bn" ? "২. Location (AI)" : "2. Location (AI)"}
                                  </option>
                                  <option value="suggest_camera">
                                    {language === "bn" ? "৩. Camera Move (AI)" : "3. Camera Move (AI)"}
                                  </option>
                                  <option value="polish_visual">
                                    {language === "bn" ? "৪. Visual Prompt (EN)" : "4. Visual Prompt (EN)"}
                                  </option>
                                  <option value="polish_dialogue">
                                    {language === "bn" ? "৫. Dialogue Flow (AI)" : "5. Dialogue Flow (AI)"}
                                  </option>
                                  <option value="suggest_duration">
                                    {language === "bn" ? "৬. Duration টাইম (AI)" : "6. Duration Time (AI)"}
                                  </option>
                                  <option value="split_shot">
                                    {language === "bn" ? "✂ ২টি সাব-শটে ভাগ করুন" : "✂ Split into 2 Sub-Shots"}
                                  </option>
                                </select>
                              </div>
                            </div>

                            {/* Row 2: Camera Move (own clean row) + Active Preset stays selected */}
                            <div className="mt-3">
                              <label className="mb-1 block text-xs text-slate-400">
                                {language === "bn" ? "Camera Move (ক্যামেরা অ্যাঙ্গেল)" : "Camera Move"}
                              </label>
                              <div className="grid gap-2 sm:grid-cols-12">
                                <BufferedInput
                                  type="text"
                                  value={scene.cameraMove}
                                  onCommit={(val) =>
                                    updateScene(scene.id, { cameraMove: val })
                                  }
                                  placeholder="e.g. Slow Dolly Push-In"
                                  className="w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none sm:col-span-6"
                                />
                                <select
                                  value={
                                    CAMERA_MOVE_PRESETS.some((cp) => cp.value === scene.cameraMove)
                                      ? scene.cameraMove
                                      : ""
                                  }
                                  onChange={(e) => {
                                    if (!e.target.value) return;
                                    updateScene(scene.id, { cameraMove: e.target.value });
                                  }}
                                  className="w-full min-w-0 rounded-lg border border-teal-500/40 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-teal-200 focus:border-teal-400 focus:outline-none sm:col-span-6"
                                >
                                  <option value="">
                                    {language === "bn"
                                      ? "কাস্টম / প্রিসেট বেছে নিন..."
                                      : "Custom / Pick preset..."}
                                  </option>
                                  {CAMERA_MOVE_GROUPS.map((grp) => (
                                    <optgroup
                                      key={grp.id}
                                      label={language === "bn" ? grp.labelBn : grp.labelEn}
                                    >
                                      {CAMERA_MOVE_PRESETS.filter((cp) => cp.category === grp.id).map((cp) => (
                                        <option key={cp.value} value={cp.value}>
                                          {cp.value} — {cp.bn}
                                        </option>
                                      ))}
                                    </optgroup>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {/* Shot-Level Tags, Props & Attached Bible Keywords (kept in every shot) */}
                            <div className="mt-2.5">
                              {/* Shot-Level Attached Bible Keywords (Char / Look / Env / Props) */}
                              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                {(scene.attachedKeywords || []).map((kw: any) => (
                                  <span
                                    key={`shkw-${scene.id}-${kw}`}
                                    className="inline-flex items-center gap-1 rounded-full border border-teal-500/40 bg-teal-500/15 px-2 py-0.5 text-[9.5px] font-semibold text-teal-200"
                                  >
                                    {kw}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = (scene.attachedKeywords || []).filter((x: any) => x !== kw);
                                        updateScene(scene.id, { attachedKeywords: next.length > 0 ? next : undefined });
                                      }}
                                      className="text-teal-300/80 hover:text-rose-300"
                                    >
                                      ×
                                    </button>
                                  </span>
                                ))}
                                {(bibleAttachOptions.chars.length + bibleAttachOptions.looks.length + bibleAttachOptions.envs.length + bibleAttachOptions.props.length) > 0 && (
                                  <select
                                    value=""
                                    onChange={(e) => {
                                      if (!e.target.value) return;
                                      const next = Array.from(new Set([...(scene.attachedKeywords || []), e.target.value]));
                                      updateScene(scene.id, { attachedKeywords: next });
                                    }}
                                    className="rounded-full border border-teal-500/40 bg-slate-950 px-2 py-0.5 text-[9.5px] font-semibold text-teal-200 focus:border-teal-400 focus:outline-none"
                                  >
                                    <option value="">{language === "bn" ? "+ শট কীওয়ার্ড অ্যাটাচ..." : "+ Attach Shot Keyword..."}</option>
                                    {bibleAttachOptions.chars.length > 0 && (
                                      <optgroup label={language === "bn" ? "ক্যারেক্টার" : "Characters"}>
                                        {bibleAttachOptions.chars.map((o: any) => <option key={o.token} value={o.token}>{o.label}</option>)}
                                      </optgroup>
                                    )}
                                    {bibleAttachOptions.looks.length > 0 && (
                                      <optgroup label={language === "bn" ? "লুক ভ্যারিয়েন্টস" : "Character Looks"}>
                                        {bibleAttachOptions.looks.map((o: any) => <option key={o.token} value={o.token}>{o.label}</option>)}
                                      </optgroup>
                                    )}
                                    {bibleAttachOptions.envs.length > 0 && (
                                      <optgroup label={language === "bn" ? "এনভায়রনমেন্ট" : "Environments"}>
                                        {bibleAttachOptions.envs.map((o: any) => <option key={o.token} value={o.token}>{o.label}</option>)}
                                      </optgroup>
                                    )}
                                    {bibleAttachOptions.props.length > 0 && (
                                      <optgroup label={language === "bn" ? "হিরো প্রপস" : "Hero Props"}>
                                        {bibleAttachOptions.props.map((o: any) => <option key={o.token} value={o.token}>{o.label}</option>)}
                                      </optgroup>
                                    )}
                                  </select>
                                )}
                              </div>
                            </div>

                            {/* Dialogues */}
                            <div className="mt-3 space-y-2 border-t border-slate-800 pt-3">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                                  <MessageSquare className="h-3.5 w-3.5 text-teal-400" />
                                  {language === "bn" ? "Dialogue Flow (সংলাপ)" : "Dialogue Flow"}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => autoCalcShotDuration(scene)}
                                    className="rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                                    title={
                                      language === "bn"
                                        ? "এই শটের ডায়লগ ও মোশন দেখে টাইম ডিউরেশন অটো-সেট করুন"
                                        : "Auto-calculate & set this shot's duration from dialogue & action"
                                    }
                                  >
                                    {language === "bn"
                                      ? `⏱ টাইম সেট (${scene.durationSec}s)`
                                      : `⏱ Auto Time (${scene.durationSec}s)`}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => addDialogue(scene.id)}
                                    className="text-xs font-semibold text-teal-300 hover:text-teal-200"
                                  >
                                    + Add Line
                                  </button>
                                </div>
                              </div>
                              {scene.dialogues.map((line: any, dIdx: number) => (
                                <div
                                  key={line.id}
                                  className="grid gap-2 rounded-xl border border-slate-800/80 bg-slate-950/80 p-2.5 sm:grid-cols-12"
                                >
                                  {(() => {
                                    const bibleCharNames = Array.from(
                                      new Set(
                                        (audience.characterCards || [])
                                          .map((c: any) => (c.name || "").trim())
                                          .filter(Boolean)
                                      )
                                    );
                                    const curSpk = (line.speaker || "Narrator").trim() || "Narrator";
                                    const isCustomSpk =
                                      curSpk !== "Narrator" &&
                                      !bibleCharNames.includes(curSpk);
                                    return (
                                      <select
                                        value={curSpk}
                                        onChange={(e) => {
                                          const nextSpk = e.target.value;
                                          const nextLower = nextSpk.trim().toLowerCase();
                                          const curLookObj = bibleCharacterLookOptions.find(
                                            (o: any) => o.label === line.lookLabel || o.lookName === line.lookLabel
                                          );
                                          const keepLook =
                                            nextLower !== "narrator" &&
                                            curLookObj &&
                                            curLookObj.charName.toLowerCase() === nextLower;
                                          updateScene(scene.id, {
                                            dialogues: scene.dialogues.map((d: any) =>
                                              d.id === line.id
                                                ? {
                                                    ...d,
                                                    speaker: nextSpk,
                                                    lookLabel: keepLook ? d.lookLabel : undefined,
                                                  }
                                                : d
                                            ),
                                          });
                                        }}
                                        className="w-full min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs font-semibold text-teal-200 sm:col-span-3"
                                        title={
                                          language === "bn"
                                            ? "ন্যারেটর বা লাইব্রেরি থেকে ক্যারেক্টার সিলেক্ট করুন"
                                            : "Select Narrator or a Character from the Production Bible"
                                        }
                                      >
                                        <option value="Narrator">
                                          {language === "bn" ? "Narrator (ন্যারেটর)" : "Narrator"}
                                        </option>
                                        {bibleCharNames.map((nm) => (
                                          <option key={`spk-${String(nm)}`} value={String(nm)}>
                                            {String(nm)}
                                          </option>
                                        ))}
                                        {isCustomSpk && (
                                          <option value={curSpk}>{curSpk}</option>
                                        )}
                                      </select>
                                    );
                                  })()}
                                  {(() => {
                                    const curSpk = (line.speaker || "Narrator").trim() || "Narrator";
                                    const spkLower = curSpk.toLowerCase();
                                    const charLooks =
                                      spkLower === "narrator"
                                        ? []
                                        : bibleCharacterLookOptions.filter(
                                            (o: any) => o.charName.toLowerCase() === spkLower
                                          );
                                    const curLookVal = line.lookLabel || "";
                                    const hasLegacyLook =
                                      Boolean(curLookVal) &&
                                      !charLooks.some((o: any) => o.label === curLookVal);
                                    return (
                                      <select
                                        value={curLookVal}
                                        disabled={charLooks.length === 0 && !hasLegacyLook}
                                        onChange={(e) => {
                                          const picked = e.target.value;
                                          const matched = charLooks.find(
                                            (o: any) => o.label === picked || o.lookName === picked
                                          );
                                          const patch: Partial<typeof line> = { lookLabel: picked || undefined };
                                          if (matched?.poseAction && !(line.action || "").trim()) {
                                            patch.action = matched.poseAction;
                                          }
                                          updateScene(scene.id, {
                                            dialogues: scene.dialogues.map((d: any) =>
                                              d.id === line.id ? { ...d, ...patch } : d
                                            ),
                                          });
                                        }}
                                        className="w-full min-w-0 rounded-lg border border-fuchsia-500/35 bg-slate-900 px-1.5 py-1.5 text-[11px] text-fuchsia-200 disabled:cursor-not-allowed disabled:opacity-45 sm:col-span-3"
                                        title={
                                          spkLower === "narrator"
                                            ? language === "bn"
                                              ? "ন্যারেটরের আলাদা কোনো লুক নেই"
                                              : "No looks for Narrator"
                                            : language === "bn"
                                            ? `${curSpk}-এর জন্য সেভ করা রোল/লুক সিলেক্ট করুন`
                                            : `Select a persona / look for ${curSpk} (auto-fills signature pose if blank)`
                                        }
                                      >
                                        <option value="">
                                          {charLooks.length === 0
                                            ? spkLower === "narrator"
                                              ? language === "bn"
                                                ? "— (ন্যারেটর)"
                                                : "— (Narrator)"
                                              : language === "bn"
                                              ? "লুক নেই (Bible-এ যোগ করুন)"
                                              : "No looks yet"
                                            : language === "bn"
                                            ? "রোল / লুক..."
                                            : "Persona / Look..."}
                                        </option>
                                        {charLooks.map((opt: any, oi: number) => (
                                          <option key={`dlk-${oi}`} value={opt.label}>
                                            {opt.lookName}
                                          </option>
                                        ))}
                                        {hasLegacyLook && (
                                          <option value={curLookVal}>{curLookVal}</option>
                                        )}
                                      </select>
                                    );
                                  })()}
                                  <BufferedInput
                                    type="text"
                                    list="ss-emotion-list"
                                    value={line.emotion}
                                    onCommit={(val) =>
                                      updateDialogue(scene.id, line.id, "emotion", val)
                                    }
                                    className="w-full min-w-0 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-300 sm:col-span-2"
                                    placeholder="Tone / Emotion"
                                    title={language === "bn" ? "কণ্ঠের ভাব / টোন (ড্রপডাউন বা ম্যানুয়াল)" : "Voice tone / emotion (dropdown or manual)"}
                                  />
                                  <BufferedInput
                                    type="text"
                                    list="ss-motion-list"
                                    value={line.action || ""}
                                    onCommit={(val) =>
                                      updateDialogue(scene.id, line.id, "action", val)
                                    }
                                    className="w-full min-w-0 rounded-lg border border-emerald-500/30 bg-slate-900 px-2.5 py-1.5 text-xs text-emerald-200 sm:col-span-4"
                                    placeholder={
                                      language === "bn" ? "মোশন / অ্যাক্টিং..." : "Motion / Acting..."
                                    }
                                    title={
                                      language === "bn"
                                        ? "এই সংলাপের সময় ক্যারেক্টার কী করছে (ড্রপডাউন বা ম্যানুয়াল)"
                                        : "Character motion / acting during this line (dropdown or manual)"
                                    }
                                  />
                                  <BufferedTextarea
                                    rows={2}
                                    value={line.text}
                                    onCommit={(val) =>
                                      updateDialogue(scene.id, line.id, "text", val)
                                    }
                                    className="min-h-[40px] w-full min-w-0 resize-y rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs leading-relaxed text-slate-100 focus:border-teal-500/70 focus:outline-none sm:col-span-11"
                                    placeholder={
                                      (line.language || defaultDialogueLang) === "bn"
                                        ? "বাংলা সংলাপ লিখুন..."
                                        : (line.language || defaultDialogueLang) === "hi"
                                        ? "हिंदी संवाद लिखें..."
                                        : "Dialogue line..."
                                    }
                                    title={
                                      language === "bn"
                                        ? "নিচের কোণা টেনে বড় বা ছোট করুন"
                                        : "Drag bottom corner to resize"
                                    }
                                  />
                                  <div className="flex flex-row items-center justify-end gap-1 self-start sm:col-span-1 sm:flex-col sm:justify-start">
                                    <button
                                      type="button"
                                      disabled={dIdx === 0}
                                      onClick={() => moveDialogue(scene.id, line.id, "up")}
                                      className="flex h-5 w-6 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                      title={language === "bn" ? "সংলাপটি উপরে নিন" : "Move dialogue up"}
                                    >
                                      <ArrowUp className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={dIdx === scene.dialogues.length - 1}
                                      onClick={() => moveDialogue(scene.id, line.id, "down")}
                                      className="flex h-5 w-6 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-300 transition hover:border-teal-500/60 hover:text-teal-300 disabled:cursor-not-allowed disabled:opacity-30"
                                      title={language === "bn" ? "সংলাপটি নিচে নিন" : "Move dialogue down"}
                                    >
                                      <ArrowDown className="h-3 w-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void removeDialogue(scene.id, line.id)}
                                      className="flex h-5 w-6 items-center justify-center rounded border border-transparent text-slate-500 transition hover:border-rose-500/40 hover:text-rose-400"
                                      title={language === "bn" ? "লাইন ডিলিট করুন" : "Remove line"}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Visual Prompt (AI-generated at bottom after Dialogue & Personas) */}
                            <div className="mt-3 border-t border-slate-800 pt-3">
                              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                                <label className="text-xs text-slate-400">
                                  {language === "bn"
                                    ? "Visual Prompt (ইংরেজি ভিজ্যুয়াল বিবরণ)"
                                    : "Visual Prompt (English Visual Description)"}
                                </label>
                                <select
                                  value=""
                                  onChange={(e) => {
                                    const cue = e.target.value;
                                    if (!cue) return;
                                    const base = (scene.visualPrompt || "").trim();
                                    if (base.toLowerCase().includes(cue.toLowerCase())) {
                                      e.target.value = "";
                                      return;
                                    }
                                    const sep = base && !base.endsWith(".") && !base.endsWith(",") ? ", " : base ? " " : "";
                                    updateScene(scene.id, { visualPrompt: `${base}${sep}${cue}` });
                                    e.target.value = "";
                                  }}
                                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10.5px] font-semibold text-amber-200 focus:border-amber-400 focus:outline-none"
                                >
                                  <option value="">
                                    {language === "bn" ? "+ লাইটিং/মুড কিউ যোগ" : "+ Add Visual Cue"}
                                  </option>
                                  {VISUAL_CUE_PRESETS.map((vc) => (
                                    <option key={vc.label} value={vc.cue}>
                                      {vc.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <BufferedTextarea
                                rows={3}
                                value={scene.visualPrompt}
                                onCommit={(val) =>
                                  updateScene(scene.id, { visualPrompt: val })
                                }
                                placeholder="Describe framing, lighting, character action, mood, and environment in English..."
                                className="w-full min-w-0 resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-100 focus:border-teal-500 focus:outline-none"
                              />
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={aiShotBusyId === scene.id}
                                  onClick={() => void handleQuickAiShotAction(scene, "fill_all")}
                                  className="inline-flex min-w-[90px] shrink-0 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-md border border-teal-500/45 bg-teal-500/15 px-2.5 py-1 text-[10.5px] font-bold text-teal-200 hover:bg-teal-500/25 disabled:cursor-wait disabled:border-amber-400/70 disabled:bg-amber-500/25 disabled:text-amber-100 disabled:opacity-100"
                                >
                                  {aiShotBusyId === scene.id ? (
                                    <span key="bot-busy" className="inline-flex items-center gap-1.5">
                                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-amber-300" />
                                      <span>{language === "bn" ? "কাজ চলছে..." : "Working..."}</span>
                                    </span>
                                  ) : (
                                    <span key="bot-idle" className="inline-flex items-center gap-1">
                                      <Sparkles className="h-3 w-3 shrink-0" />
                                      <span>{language === "bn" ? "সব পূরণ (AI)" : "AI Fill All"}</span>
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={aiShotBusyId === scene.id}
                                  onClick={() => void handleQuickAiShotAction(scene, "polish_visual")}
                                  className="inline-flex min-w-[116px] shrink-0 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-md border border-purple-500/45 bg-purple-500/15 px-2.5 py-1 text-[10.5px] font-semibold text-purple-200 hover:bg-purple-500/25 disabled:cursor-wait disabled:opacity-55"
                                >
                                  {aiShotBusyId === scene.id ? (
                                    <span key="vp-busy" className="inline-flex items-center gap-1.5">
                                      <Loader2 className="h-3 w-3 shrink-0 animate-spin text-purple-300" />
                                      <span>{language === "bn" ? "তৈরি হচ্ছে..." : "Running..."}</span>
                                    </span>
                                  ) : (
                                    <span key="vp-idle" className="inline-flex items-center gap-1">
                                      <Sparkles className="h-3 w-3 shrink-0" />
                                      <span>{language === "bn" ? "AI ভিজ্যুয়াল প্রম্পট" : "AI Visual Prompt"}</span>
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={aiShotBusyId === scene.id}
                                  onClick={() => void handleQuickAiShotAction(scene, "suggest_duration")}
                                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-1 text-[10.5px] font-semibold text-amber-200 transition hover:bg-amber-500/25 disabled:opacity-50"
                                >
                                  {language === "bn" ? "⏱ AI টাইম" : "⏱ AI Time"}
                                </button>
                              </div>
                            </div>

                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
    </>
  );
});
