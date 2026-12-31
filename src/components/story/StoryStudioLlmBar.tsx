import React from "react";
import { Plus, Sparkles, Loader2, AlertCircle, RefreshCw, Cpu, CheckCircle2, ChevronLeft, ChevronRight } from "lucide-react";
import { fetchAvailableModels, loadAndActivateModel } from "../../utils/llm";
import { formatRateLabel } from "../../utils/currency";

export const StoryStudioLlmBar: React.FC<any> = ({
  onUpdateProviderModel,
  currency,
  SAMPLE_CREATIVE_PROMPTS,
  activeProvider,
  activeShot,
  availableModels,
  dict,
  errorMsg,
  handleCreateSceneForShot,
  handleGenerate,
  handleGenerateAllShotsToScenes,
  language,
  llmProviders,
  loading,
  modelBusy,
  processStatus,
  promptInput,
  scenes,
  selectedProviderId,
  selectedShotNumber,
  setAvailableModels,
  setErrorMsg,
  setModelBusy,
  setProcessStatus,
  setPromptInput,
  setSelectedProviderId,
  setSelectedShotNumber,
  shotDivisions,
}) => {
  return (
    <>
      {/* LLM Connector Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-teal-400" />
            <h3 className="text-sm font-semibold text-slate-100">
              AI Script Generator (Local & Optional Paid LLMs)
            </h3>
          </div>
          {activeProvider && (
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                activeProvider.tier === "free_local"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300"
              }`}
            >
              {activeProvider.tier === "free_local"
                ? dict.freeLocalBadge
                : dict.optionalPaidBadge}{" "}
              · {formatRateLabel(activeProvider.costPerUnitUsd, activeProvider.unitLabel, currency)}
            </span>
          )}
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4">
            <label className="block text-xs font-medium text-slate-300">
              Select LLM Engine
            </label>
            <select
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
            >
              {llmProviders.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.tier === "free_local" ? "FREE" : "PAID"})
                </option>
              ))}
            </select>
            {activeProvider && (() => {
              const modelList = availableModels[activeProvider.id] || [];
              const runFetch = async () => {
                setModelBusy(true);
                setErrorMsg(null);
                setProcessStatus({ phase: "working", message: `Connecting to ${activeProvider.name}...` });
                try {
                  const list = await fetchAvailableModels(activeProvider, (m) =>
                    setProcessStatus({ phase: "working", message: m })
                  );
                  setAvailableModels((prev: any) => ({ ...prev, [activeProvider.id]: list }));
                  setProcessStatus({
                    phase: "ready",
                    message: `Found ${list.length} available model(s) on ${activeProvider.name}. Select one to load.`,
                  });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setErrorMsg(msg);
                  setProcessStatus({ phase: "error", message: msg });
                } finally {
                  setModelBusy(false);
                }
              };
              const runLoad = async (targetModel: string) => {
                setModelBusy(true);
                setErrorMsg(null);
                try {
                  const msg = await loadAndActivateModel(activeProvider, targetModel, (m) =>
                    setProcessStatus({ phase: "working", message: m })
                  );
                  onUpdateProviderModel?.(activeProvider.id, targetModel);
                  setProcessStatus({ phase: "ready", message: msg });
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  setErrorMsg(msg);
                  setProcessStatus({ phase: "error", message: msg });
                } finally {
                  setModelBusy(false);
                }
              };
              return (
                <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs text-slate-400">
                  <p className="truncate font-mono text-[11px] text-teal-300">
                    {activeProvider.endpoint}
                  </p>
                  <p className="text-[11px]">
                    Active Model: <span className="font-mono text-slate-200">{activeProvider.model}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={runFetch}
                      disabled={modelBusy}
                      className="inline-flex items-center gap-1 rounded-md border border-teal-500/40 bg-teal-500/10 px-2 py-1 text-[10.5px] font-semibold text-teal-300 hover:bg-teal-500/20 disabled:opacity-50"
                    >
                      {modelBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                      {language === "bn" ? "মডেল খুঁজুন" : "Fetch Models"}
                    </button>
                    <button
                      type="button"
                      onClick={() => runLoad(activeProvider.model)}
                      disabled={modelBusy || !activeProvider.model.trim()}
                      className="inline-flex items-center gap-1 rounded-md bg-teal-500 px-2 py-1 text-[10.5px] font-semibold text-slate-950 hover:bg-teal-400 disabled:opacity-50"
                    >
                      <Cpu className="h-3 w-3" />
                      {language === "bn" ? "লোড করুন" : "Load Model"}
                    </button>
                  </div>
                  {modelList.length > 0 && (
                    <select
                      value={activeProvider.model}
                      onChange={(e) => runLoad(e.target.value)}
                      className="w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[11px] text-slate-100 focus:border-teal-500 focus:outline-none"
                    >
                      {!modelList.some((m: any) => m.id === activeProvider.model) && activeProvider.model && (
                        <option value={activeProvider.model}>{activeProvider.model}</option>
                      )}
                      {modelList.map((m: any) => (
                        <option key={m.id} value={m.id}>
                          {m.label}{m.details ? ` — ${m.details}` : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="space-y-3 lg:col-span-8">
            {shotDivisions.length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-2 rounded-xl border border-teal-500/30 bg-slate-950/70 px-2.5 py-1.5">
                <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wider text-teal-300">
                  {language === "bn" ? "সিন:" : "Scene:"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const idx = shotDivisions.findIndex((x: any) => x.shotNumber === selectedShotNumber);
                    const prev = shotDivisions[idx > 0 ? idx - 1 : shotDivisions.length - 1];
                    setSelectedShotNumber(prev.shotNumber);
                    setPromptInput(
                      `Shot ${prev.shotNumber} (${prev.timecode}, ${prev.durationSec}s) — ${prev.act}. Camera: ${prev.camera}. Beat: ${prev.beat}`
                    );
                  }}
                  title="Previous Shot"
                  className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <select
                  value={selectedShotNumber || shotDivisions[0].shotNumber}
                  onChange={(e) => {
                    const num = Number(e.target.value);
                    setSelectedShotNumber(num);
                    const sh = shotDivisions.find((x: any) => x.shotNumber === num);
                    if (sh) {
                      setPromptInput(
                        `Scene ${sh.shotNumber} (${sh.timecode}, ${sh.durationSec}s) — ${sh.act}. Camera: ${sh.camera}. Beat: ${sh.beat}`
                      );
                    }
                  }}
                  className="min-w-[200px] flex-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-slate-100"
                >
                  {shotDivisions.map((sh: any) => {
                    const count = scenes.filter((sc: any) => sc.shotNumber === sh.shotNumber).length;
                    return (
                      <option key={sh.shotNumber} value={sh.shotNumber}>
                        SCENE {sh.shotNumber} · {sh.timecode} · {sh.act} ({count} {count === 1 ? "shot" : "shots"} · plan ~{sh.suggestedScenes || 3} shots)
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const idx = shotDivisions.findIndex((x: any) => x.shotNumber === selectedShotNumber);
                    const next = shotDivisions[idx >= 0 && idx < shotDivisions.length - 1 ? idx + 1 : 0];
                    setSelectedShotNumber(next.shotNumber);
                    setPromptInput(
                      `Shot ${next.shotNumber} (${next.timecode}, ${next.durationSec}s) — ${next.act}. Camera: ${next.camera}. Beat: ${next.beat}`
                    );
                  }}
                  title="Next Scene"
                  className="rounded-md border border-slate-700 bg-slate-900 p-1 text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleGenerateAllShotsToScenes}
                  title={language === "bn" ? "সব সিন ও শট/ফ্রেম অটোমেটিক তৈরি করুন" : "Auto-generate all Scenes, Shots & Frames"}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                >
                  <Sparkles className="h-3 w-3" />
                  {language === "bn" ? `সব (${shotDivisions.length})` : `All (${shotDivisions.length})`}
                </button>
              </div>
            )}

            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[10.5px] font-semibold text-slate-400">
                {language === "bn" ? "স্যাম্পল প্রম্পট:" : "Sample Prompts:"}
              </span>
              {SAMPLE_CREATIVE_PROMPTS.map((sp: any, i: number) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPromptInput(sp.text)}
                  className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10.5px] font-semibold text-slate-300 hover:border-teal-500/60 hover:text-teal-200"
                >
                  {sp.label}
                </button>
              ))}
            </div>

            <label className="block text-xs font-medium text-slate-300">
              Creative Prompt
            </label>
            <textarea
              rows={3}
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-teal-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-teal-400 disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {loading ? (language === "bn" ? "শট তৈরি হচ্ছে..." : "Generating Shots...") : (language === "bn" ? "প্রম্পট থেকে শট + ডায়লগ জেনারেট" : "Generate Shots + Dialogue")}
              </button>
              <button
                type="button"
                onClick={() => handleCreateSceneForShot(activeShot)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/60 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Plus className="h-3.5 w-3.5" />
                {activeShot
                  ? language === "bn"
                    ? `Scene ${activeShot.shotNumber}-এর শট + ডায়লগ তৈরি`
                    : `Create Shot + Dialogue (Scene ${activeShot.shotNumber})`
                  : language === "bn"
                  ? "প্রম্পট থেকে শট + ডায়লগ তৈরি"
                  : "Create Shot + Dialogue from Prompt"}
              </button>
              <span className="text-[11px] text-slate-500">
                Supports LM Studio (localhost:1234/v1) & Ollama (localhost:11434/v1)
              </span>
            </div>
          </div>
        </div>

        {processStatus && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3 py-2 font-mono text-[11.5px] ${
              processStatus.phase === "error"
                ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                : processStatus.phase === "ready"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                : "border-teal-500/30 bg-teal-500/10 text-teal-200"
            }`}
          >
            {processStatus.phase === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0" />
            ) : processStatus.phase === "ready" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
            )}
            <span>{processStatus.message}</span>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}


      </div>
    </>
  );
};
