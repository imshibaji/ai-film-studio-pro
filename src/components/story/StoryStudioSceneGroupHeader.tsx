import React from "react";
import { Plus, Copy, ChevronRight, ChevronDown } from "lucide-react";
import { t } from "../../utils/i18n";
import { formatMmSs, sortScenesByParentGroup } from "../../utils/storyboard";
import { BufferedInput, BufferedTextarea } from "../common/BufferedField";

export const StoryStudioSceneGroupHeader: React.FC<any> = React.memo(({
  addSceneToGroup,
  aiSceneLookBusyKey,
  audience,
  autoCalcSceneDuration,
  bibleAttachOptions,
  bibleCharacterLookOptions,
  collapsedShotIds,
  copyPrevSceneLastShot,
  group,
  handleGenerateSceneLook,
  hasActiveChild,
  isCollapsed,
  language,
  onChangeShotDivisions,
  openSceneLookKey,
  resetSceneDetailsAndLook,
  scenes,
  setGroupShotsCollapsed,
  setOpenSceneLookKey,
  shotDivisions,
  toggleSceneGroup,
  updateSceneDetails,
  updateSceneKeywords,
  updateSceneLookOverride,
}) => {
  return (
    <>
                  {/* Group Header (Double-Line: full title on Row 1, action toolbar on Row 2) */}
                  <div className="bg-slate-950/60">
                    {/* Row 1: Scene Title (single-line compact when collapsed, full wrap when expanded) */}
                    <div
                      role="button"
                      tabIndex={0}
                      data-collapse-toggle="true"
                      aria-expanded={!isCollapsed}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSceneGroup(group.key);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          e.stopPropagation();
                          toggleSceneGroup(group.key);
                        }
                      }}
                      className={`flex cursor-pointer select-none justify-between gap-2 px-4 transition-colors hover:bg-slate-900/80 ${isCollapsed ? "items-center py-2" : "items-start pt-2.5 pb-1.5"}`}
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2">
                        {isCollapsed ? (
                          <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronDown className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                        )}
                        <span className="mt-0.5 shrink-0 rounded bg-amber-500/20 px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-300">
                          {group.key > 0 ? `SCENE ${group.key}` : "GENERAL"}
                        </span>
                        <span className={`min-w-0 flex-1 text-xs font-bold leading-snug text-slate-100 ${isCollapsed ? "truncate" : "break-words"}`}>
                          {group.title}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="shrink-0 whitespace-nowrap rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-300">
                          {group.items.length} {language === "bn" ? "শট" : group.items.length === 1 ? "shot" : "shots"} · {group.totalDur}s
                        </span>
                        {isCollapsed && group.key > 0 && (
                          <>
                            <span className="shrink-0 whitespace-nowrap rounded border border-cyan-500/35 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-cyan-200">
                              ⏱ {formatMmSs(group.totalDur)}
                            </span>
                            {(() => {
                              const div = shotDivisions.find((d: any) => d.shotNumber === group.key);
                              const hasSceneOv = Boolean((div?.lookOverride || "").trim());
                              return hasSceneOv ? (
                                <span
                                  className="shrink-0 whitespace-nowrap rounded border border-fuchsia-500/50 bg-fuchsia-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-fuchsia-200"
                                  title={div?.lookOverride || ""}
                                >
                                  👗 {language === "bn" ? "লুক" : "Look"}
                                </span>
                              ) : null;
                            })()}
                          </>
                        )}
                      </div>
                    </div>
                    {/* Row 2: Left-aligned Scene Action Toolbar (visible only when expanded) */}
                    {!isCollapsed && (
                    <div className="flex flex-wrap items-center justify-start gap-1.5 border-t border-slate-800/60 bg-slate-950/35 px-4 py-1.5">
                      {group.key > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            autoCalcSceneDuration(group.key);
                          }}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                          title={
                            language === "bn"
                              ? "এই সিনের সব শটের ডায়লগ/অ্যাকশন দেখে টাইম ক্যালকুলেট ও Scene Division-এ সিঙ্ক করুন"
                              : "Auto-calculate all shot durations in this scene & sync total to Scene Division Plan"
                          }
                        >
                          {language === "bn"
                            ? `⏱ টাইম (${formatMmSs(group.totalDur)})`
                            : `⏱ Time (${formatMmSs(group.totalDur)})`}
                        </button>
                      )}
                      {group.key > 0 && onChangeShotDivisions && (() => {
                        const div = shotDivisions.find((d: any) => d.shotNumber === group.key);
                        const hasSceneOv = Boolean((div?.lookOverride || "").trim());
                        const hasSceneDet = Boolean((div?.sceneDetails || "").trim());
                        return (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenSceneLookKey((prev: any) => {
                                const nextOpen = prev === group.key ? null : group.key;
                                if (nextOpen !== null && !hasSceneOv && group.key > 1) {
                                  const orderedPrev = sortScenesByParentGroup(scenes).filter(
                                    (s) => (s.shotNumber || 0) > 0 && (s.shotNumber || 0) < group.key
                                  );
                                  const lastPrevShot = orderedPrev[orderedPrev.length - 1];
                                  const prevDivFallback = [...shotDivisions]
                                    .filter((d) => d.shotNumber < group.key && (d.lookOverride || "").trim())
                                    .sort((a, b) => b.shotNumber - a.shotNumber)[0];
                                  const startLook =
                                    (lastPrevShot?.lookOverride || "").trim() ||
                                    (prevDivFallback?.lookOverride || "").trim();
                                  if (startLook) {
                                    updateSceneLookOverride(group.key, startLook);
                                  }
                                }
                                return nextOpen;
                              });
                            }}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-semibold ${
                              hasSceneOv
                                ? "border-fuchsia-500/60 bg-fuchsia-500/15 text-fuchsia-200"
                                : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-fuchsia-500/40 hover:text-fuchsia-200"
                            }`}
                            title={
                              language === "bn"
                                ? "এই সিনের সব শটের জন্য পোশাক/লুক ওভাররাইড সেট করুন"
                                : "Set Scene-level Wardrobe / Look Override for all shots in this scene"
                            }
                          >
                            {hasSceneDet ? "📝" : "👗"} {hasSceneOv || hasSceneDet ? (language === "bn" ? "ডিটেইলস ও লুক ✓" : "Details & Look ✓") : (language === "bn" ? "সিন ডিটেইলস ও লুক" : "Details & Look")}
                          </button>
                        );
                      })()}
                      {(() => {
                        const groupIds = group.items.map((x: any) => x.scene.id);
                        const allGroupCollapsed =
                          groupIds.length > 0 && groupIds.every((id: any) => Boolean(collapsedShotIds[id]));
                        return (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setGroupShotsCollapsed(group.key, groupIds, !allGroupCollapsed);
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/90 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/50 hover:text-teal-200"
                            title={
                              allGroupCollapsed
                                ? language === "bn"
                                  ? "এই সিনের সব শট খুলুন"
                                  : "Expand all shots in this scene"
                                : language === "bn"
                                ? "এই সিনের সব শট ছোট করুন"
                                : "Collapse all shots in this scene"
                            }
                          >
                            {allGroupCollapsed ? (
                              <ChevronDown className="h-3 w-3 text-teal-300" />
                            ) : (
                              <ChevronRight className="h-3 w-3 text-slate-400" />
                            )}
                            {allGroupCollapsed
                              ? language === "bn" ? "সব খুলুন" : "Expand All"
                              : language === "bn" ? "সব ছোট" : "Collapse All"}
                          </button>
                        );
                      })()}
                      <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        addSceneToGroup(group.key);
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[10.5px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                      title={
                        language === "bn"
                          ? "এই সিনের ভেতরেই নতুন শট যোগ করুন"
                          : "Add a new shot inside this scene"
                      }
                    >
                      <Plus className="h-3 w-3" />
                      {language === "bn" ? "শট যোগ" : "Add Shot"}
                      </button>
                    </div>
                    )}
                  </div>

                  {/* Scene-level Look / Wardrobe Override Bar */}
                  {openSceneLookKey === group.key && group.key > 0 && onChangeShotDivisions && (() => {
                    const div = shotDivisions.find((d: any) => d.shotNumber === group.key);
                    const val = div?.lookOverride || "";
                    const sceneDetVal = div?.sceneDetails || "";
                    return (
                      <div
                        className="space-y-2 border-b border-fuchsia-500/25 bg-fuchsia-950/20 px-3 py-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <label className="text-[10.5px] font-bold text-teal-300">
                              {`Scene ${group.key}${div?.act?.trim() ? `: ${div.act.trim()}` : ""} — `}
                              {language === "bn"
                                ? "সিন ডিটেইলস (সব শটে অটো-ক্যারি করবে)"
                                : "Scene Details (carries into ALL shots)"}
                            </label>
                            <button
                              type="button"
                              disabled={!shotDivisions.some((d: any) => d.shotNumber < group.key)}
                              onClick={() => copyPrevSceneLastShot(group.key)}
                              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-slate-600/80 bg-slate-800/80 px-2 py-0.5 text-[10px] font-semibold text-slate-200 transition hover:border-teal-400/60 hover:text-teal-200 disabled:cursor-not-allowed disabled:opacity-40"
                              title={
                                language === "bn"
                                  ? "আগের সিনের শেষ শট থেকে Location, Details, Look ও Props/Tags কপি করুন"
                                  : "Copy Location, Details, Look & Props/Tags from the previous scene's LAST shot"
                              }
                            >
                              {language === "bn" ? "⏮ আগের সিনের শেষ শট" : "⏮ Copy Prev Scene"}
                            </button>
                            {(((audience.environmentCards || []).length > 0) || ((audience.propCards || []).length > 0)) && (
                              <select
                                value=""
                                onChange={(e) => {
                                  if (!e.target.value) return;
                                  const next = sceneDetVal.trim()
                                    ? `${sceneDetVal.trim()} | ${e.target.value}`
                                    : e.target.value;
                                  updateSceneDetails(group.key, next);
                                }}
                                className="max-w-[190px] rounded-md border border-teal-500/35 bg-slate-950 px-1.5 py-0.5 text-[10px] font-semibold text-teal-200 focus:border-teal-400 focus:outline-none"
                              >
                                <option value="">
                                  {language === "bn" ? "+ লোকেশন / প্রপস যোগ..." : "+ Attach Env / Prop..."}
                                </option>
                                {(audience.environmentCards || []).length > 0 && (
                                  <optgroup label={language === "bn" ? "এনভায়রনমেন্ট (Bible)" : "Environments (Bible)"}>
                                    {(audience.environmentCards || []).filter((ev: any) => (ev.name || "").trim()).map((ev: any) => (
                                      <option
                                        key={`sev-${ev.id}`}
                                        value={`Environment: ${[ev.name, ev.timeOfDay, ev.weatherMood, ev.lightingDetails].filter(Boolean).join(", ")}`}
                                      >
                                        {ev.name}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                {(audience.propCards || []).length > 0 && (
                                  <optgroup label={language === "bn" ? "হিরো প্রপস (Bible)" : "Hero Props (Bible)"}>
                                    {(audience.propCards || []).filter((pr: any) => (pr.name || "").trim()).map((pr: any) => (
                                      <option
                                        key={`spr-${pr.id}`}
                                        value={`Prop: ${[pr.name, pr.materialColor, pr.conditionEra].filter(Boolean).join(", ")}`}
                                      >
                                        {pr.name}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                              </select>
                            )}
                          </div>
                          <BufferedTextarea
                            rows={2}
                            value={sceneDetVal}
                            onCommit={(val) => updateSceneDetails(group.key, val)}
                            placeholder={
                              language === "bn"
                                ? "যেমন: রাত ৮:৩০ — অশোক নাইট-শিফট অফিসে যাওয়ার আগে ডিনার করছে (অফিস থেকে ফেরা নয়)..."
                                : "e.g. 8:30 PM — Ashok eating dinner BEFORE leaving for night-shift office (NOT returning home)..."
                            }
                            className="w-full rounded-lg border border-teal-500/35 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                          />
                          {/* Scene Attached Bible Keywords (Char / Look / Env / Props) */}
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {(div?.attachedKeywords || []).map((kw: any) => (
                              <span
                                key={`skw-${group.key}-${kw}`}
                                className="inline-flex items-center gap-1 rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-[9.5px] font-semibold text-cyan-200"
                              >
                                {kw}
                                <button
                                  type="button"
                                  onClick={() => updateSceneKeywords(group.key, (div?.attachedKeywords || []).filter((x: any) => x !== kw))}
                                  className="text-cyan-300/80 hover:text-rose-300"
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
                                  updateSceneKeywords(group.key, [...(div?.attachedKeywords || []), e.target.value]);
                                }}
                                className="rounded-full border border-cyan-500/40 bg-slate-950 px-2 py-0.5 text-[9.5px] font-semibold text-cyan-200 focus:border-cyan-400 focus:outline-none"
                              >
                                <option value="">{language === "bn" ? "+ কীওয়ার্ড অ্যাটাচ..." : "+ Attach Keyword..."}</option>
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
                            <input
                              type="text"
                              placeholder={language === "bn" ? "+ প্রপস / কীওয়ার্ড লিখে Enter..." : "+ Add prop / keyword & Enter..."}
                              onKeyDown={(e) => {
                                if (e.key !== "Enter") return;
                                e.preventDefault();
                                const raw = e.currentTarget.value.trim();
                                if (!raw) return;
                                const next = Array.from(new Set([...(div?.attachedKeywords || []), raw]));
                                updateSceneKeywords(group.key, next);
                                e.currentTarget.value = "";
                              }}
                              className="min-w-[165px] rounded-full border border-cyan-500/35 bg-slate-950 px-2.5 py-0.5 text-[10px] text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                            />
                          </div>
                        </div>
                        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto">
                          <span className="shrink-0 whitespace-nowrap text-[10.5px] font-bold text-fuchsia-200">
                            {language === "bn" ? "সিন লুক:" : "Scene Look:"}
                          </span>
                          <BufferedInput
                            type="text"
                            value={val}
                            onCommit={(nextVal) => updateSceneLookOverride(group.key, nextVal)}
                            placeholder={
                              language === "bn"
                                ? "যেমন: Piyali: বেনারসি শাড়ি... | Ashok: কুর্তা..."
                                : "e.g. Piyali: ... | Ashok: ..."
                            }
                            className="min-w-[120px] flex-1 rounded-lg border border-fuchsia-500/35 bg-slate-950 px-2.5 py-1 text-xs text-fuchsia-100 focus:border-fuchsia-400 focus:outline-none"
                          />
                          <button
                            type="button"
                            disabled={aiSceneLookBusyKey === group.key}
                            onClick={() => void handleGenerateSceneLook(group.key)}
                            className="shrink-0 whitespace-nowrap rounded-lg border border-purple-500/40 bg-purple-500/15 px-2 py-1 text-[10.5px] font-semibold text-purple-200 transition hover:bg-purple-500/25 disabled:opacity-50"
                            title={
                              language === "bn"
                                ? "আগের সিন ও ক্যারেক্টারের ফিজিক্যাল অ্যাপিয়ারেন্সের সাথে সামঞ্জস্য রেখে AI দিয়ে Scene Look তৈরি করুন (ওভারল্যাপ ছাড়াই)"
                                : "Generate continuous, non-overlapping per-character Scene Look with AI"
                            }
                          >
                            {aiSceneLookBusyKey === group.key ? "..." : "✨ AI"}
                          </button>
                          <select
                            value=""
                            onChange={(e) => {
                              if (!e.target.value) return;
                              const picked = e.target.value;
                              const merged = val.trim() ? `${val.trim()} | ${picked}` : picked;
                              updateSceneLookOverride(group.key, merged);
                            }}
                            className="w-[155px] shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] text-slate-200"
                          >
                            <option value="">
                              {bibleCharacterLookOptions.length > 0
                                ? (language === "bn" ? "ক্যারেক্টার লুক অ্যাটাচ..." : "Attach Character Look...")
                                : (language === "bn" ? "কোনো সেভড লুক নেই (Bible-এ যোগ করুন)" : "No looks yet (add in Bible)")}
                            </option>
                            {bibleCharacterLookOptions.map((opt: any, oi: number) => (
                              <option key={`bl-${oi}`} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                          {(val || sceneDetVal || (div?.attachedKeywords || []).length > 0) && (
                            <button
                              type="button"
                              onClick={() => resetSceneDetailsAndLook(group.key)}
                              className="shrink-0 whitespace-nowrap rounded-lg border border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                              title={
                                language === "bn"
                                  ? "সিন ডিটেইলস, সিন লুক ও অ্যাটাচড কীওয়ার্ড/প্রপস সব রিসেট (ফাঁকা) করুন"
                                  : "Reset (clear) Scene Details, Scene Look & attached Keywords/Props"
                              }
                            >
                              {language === "bn" ? "রিসেট" : "Reset"}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

    </>
  );
});
