import React from "react";
import { Sparkles, Loader2, RefreshCw, User, MapPin, Package, Film, LayoutTemplate, Plus } from "lucide-react";

export const ImageGenPickers: React.FC<any> = ({
  setAssetCategory,
  assetCategory,
    bn,
    characters,
    customProps,
    handleAiDesignPrompt,
    handleExtractPropsWithLlm,
    llmLoading,
    locations,
    newCharacterInput,
    newPropInput,
    selectedCharacter,
    selectedLocation,
    selectedProp,
    setCustomCharacters,
    setCustomProps,
    setNewCharacterInput,
    setNewPropInput,
    setSelectedCharacter,
    setSelectedLocation,
    setSelectedProp,
}) => {
  return (
    <>
          {/* Category Tabs */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {bn ? "ডিজাইন ক্যাটাগরি" : "Production Design Category"}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "character_sheet", label: bn ? "ক্যারেক্টার ডিজাইন" : "Character Design", Icon: User },
                  { id: "background", label: bn ? "ব্যাকগ্রাউন্ড / সেট" : "Background / Set", Icon: MapPin },
                  { id: "prop", label: bn ? "হিরো প্রপস" : "Hero Props", Icon: Package },
                  { id: "keyframe", label: bn ? "শট কীফ্রেম" : "Shot Keyframe", Icon: Film },
                  { id: "banner", label: bn ? "পোস্টার" : "Poster / Key Art", Icon: LayoutTemplate },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setAssetCategory(id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                    assetCategory === id
                      ? "border-amber-400/70 bg-amber-500/15 text-amber-200"
                      : "border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Per-Character Design Picker */}
          {assetCategory === "character_sheet" && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-teal-300">
                  {bn ? `স্টোরির ক্যারেক্টার (${characters.length})` : `Story Characters (${characters.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => void handleAiDesignPrompt()}
                  disabled={llmLoading}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-1 text-[10.5px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
                >
                  {llmLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  {bn ? "LLM দিয়ে ডিজাইন প্রম্পট" : "AI Design Prompt"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {characters.map((ch: any) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setSelectedCharacter(ch)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      selectedCharacter === ch
                        ? "border-teal-400 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newCharacterInput}
                  onChange={(e) => setNewCharacterInput(e.target.value)}
                  placeholder={bn ? "নতুন চরিত্র যোগ করুন (যেমন: রীতা - সাংবাদিক)" : "Add character (e.g., Arjun - Journalist)"}
                  className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newCharacterInput.trim();
                    if (!v) return;
                    setCustomCharacters((p: any) => Array.from(new Set([...p, v])));
                    setSelectedCharacter(v);
                    setNewCharacterInput("");
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
            </div>
          )}

          {/* Background / Set Picker */}
          {assetCategory === "background" && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-teal-300">
                  {bn ? `স্টোরির লোকেশন / সেট (${locations.length})` : `Story Locations / Sets (${locations.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => void handleAiDesignPrompt()}
                  disabled={llmLoading}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-1 text-[10.5px] font-semibold text-indigo-200 hover:bg-indigo-500/30"
                >
                  {llmLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                  {bn ? "LLM দিয়ে সেট প্রম্পট" : "AI Set Prompt"}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {locations.map((loc: any) => (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => setSelectedLocation(loc)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      selectedLocation === loc
                        ? "border-teal-400 bg-teal-500/20 text-teal-200"
                        : "border-slate-700 bg-slate-900 text-slate-300"
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Hero Props Picker */}
          {assetCategory === "prop" && (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-teal-300">
                  {bn ? `হিরো প্রপস (${customProps.length})` : `Hero Props (${customProps.length})`}
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleExtractPropsWithLlm()}
                    disabled={llmLoading}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-1 text-[10.5px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    {llmLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                    {bn ? "গল্প থেকে প্রপস বের করুন" : "Extract Props (LLM)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleAiDesignPrompt()}
                    disabled={llmLoading || !selectedProp}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-500/20 px-2 py-1 text-[10.5px] font-semibold text-indigo-200 hover:bg-indigo-500/30 disabled:opacity-50"
                  >
                    <Sparkles className="h-3 w-3" />
                    {bn ? "প্রম্পট বানান" : "AI Prop Prompt"}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {customProps.length === 0 ? (
                  <p className="text-[11px] text-slate-400">
                    {bn
                      ? 'প্রপস যোগ করুন অথবা "Extract Props (LLM)" ক্লিক করুন।'
                      : 'Add a prop below or click "Extract Props (LLM)".'}
                  </p>
                ) : (
                  customProps.map((pr: any) => (
                    <button
                      key={pr}
                      type="button"
                      onClick={() => setSelectedProp(pr)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                        selectedProp === pr
                          ? "border-teal-400 bg-teal-500/20 text-teal-200"
                          : "border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {pr}
                    </button>
                  ))
                )}
              </div>
              <div className="flex gap-1.5 pt-1">
                <input
                  type="text"
                  value={newPropInput}
                  onChange={(e) => setNewPropInput(e.target.value)}
                  placeholder={bn ? "নতুন প্রপ (যেমন: পুরোনো ডায়েরি, ট্রাম টিকেট)" : "Add prop (e.g., Old Diary, Tram Ticket)"}
                  className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newPropInput.trim();
                    if (!v) return;
                    setCustomProps((p: any) => Array.from(new Set([...p, v])));
                    setSelectedProp(v);
                    setNewPropInput("");
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-200"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              </div>
            </div>
          )}

    </>
  );
};
