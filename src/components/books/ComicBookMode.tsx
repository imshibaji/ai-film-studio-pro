import { Image as ImageIcon } from "lucide-react";
import React from "react";
import { Globe, Plus, Trash2, Sparkles, Copy, Check, ChevronLeft, ChevronDown, ChevronRight, MessageSquare, Cloud, Zap, FileText, Loader2, RotateCcw, Save, Upload } from "lucide-react";
import { BG_THEMES, BUBBLE_POSITIONS } from "./bookPublisherHelpers";

export const ComicBookMode: React.FC<any> = ({
  activeImageProvider,
  activeLangKey,
  activePanel,
  activePanelHasSavedTranslation,
  activePanelIdx,
  audience,
  bn,
  busy,
  collapsedComicChapters,
  comicCanvasRef,
  comicPanels,
  comicTranslations,
  copiedId,
  copyText,
  draggingBubbleId,
  enabledImageProviders,
  findFallbackImage,
  groupedComicChapters,
  handleAddBubble,
  handleAddComicPanel,
  handleBubblePointerDown,
  handleBubblePointerMove,
  handleBubblePointerUp,
  handleBuildChapterComicsFromScenes,
  handleDeleteBubble,
  handleDeletePanel,
  handleGenerateArtwork,
  handleGenerateComicPanelWithLlm,
  handlePullStoryBookPromptIntoPanel,
  handleSaveActivePanelTranslation,
  handleSaveShotPrompt,
  handleSelectImageProvider,
  handleTranslateActivePanel,
  handleUpdateBubble,
  handleUpdatePanel,
  handleUploadImageFile,
  mode,
  panelImages,
  panelSaveFlashId,
  promptSaveFlashKey,
  resolveSceneChapterTitle,
  scenes,
  setActivePanelIdx,
  setShowPanelPrompt,
  showPanelPrompt,
  toggleComicChapter,
  translatingPanelId,
}) => {
  return (
    <>
      {/* ==================== MODE 2: COMIC BOOK ==================== */}
      {mode === "comic" && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Panel List */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 lg:col-span-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {bn ? `কমিক স্লাইড (${comicPanels.length})` : `Comic Slides (${comicPanels.length})`}
              </span>
              <button
                type="button"
                onClick={handleAddComicPanel}
                className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-1 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/25"
              >
                <Plus className="h-3 w-3" />
                {bn ? "প্যানেল" : "Add"}
              </button>
            </div>
            <button
              type="button"
              onClick={handleBuildChapterComicsFromScenes}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-teal-500/50 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-bold text-teal-200 hover:bg-teal-500/25"
              title={
                bn
                  ? "Story Studio থেকে সব সিন ও শট চ্যাপ্টার আকারে কমিক স্লাইডে সিঙ্ক করুন"
                  : "Sync all scenes & shots from Story Studio as serialized chapters"
              }
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              {bn ? "স্টোরি থেকে কমিক সিঙ্ক" : "Sync All Comic Slides"}
            </button>
            <div ref={(el) => { if (el && !el.dataset.scrollRestored) { el.dataset.scrollRestored = "1"; try { const y = Number(localStorage.getItem("afas_bp_comic_list_scroll_v1") || 0); if (y > 0) requestAnimationFrame(() => { el.scrollTop = y; }); } catch {} } }} onScroll={(e) => { try { localStorage.setItem("afas_bp_comic_list_scroll_v1", String((e.currentTarget as HTMLDivElement).scrollTop)); } catch {} }} className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {groupedComicChapters.map((ch: any) => {
                const isChCollapsed = Boolean(collapsedComicChapters[ch.chNo]);
                return (
                  <div
                    key={ch.chNo}
                    className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950/50"
                  >
                    <button
                      type="button"
                      onClick={() => toggleComicChapter(ch.chNo)}
                      className="flex w-full items-center gap-1.5 bg-slate-900/90 px-2 py-1.5 text-left text-[11px] font-bold hover:bg-slate-800/80"
                    >
                      {isChCollapsed ? (
                        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                      )}
                      {ch.chNo > 0 && (
                        <span className="shrink-0 font-mono text-[10px] text-amber-300">
                          {bn ? `অ${ch.chNo}` : `CH ${ch.chNo}`}
                        </span>
                      )}
                      <span className="truncate text-slate-200">{ch.chTitle}</span>
                      <span className="ml-auto shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9.5px] text-slate-300">
                        {ch.items.length}
                      </span>
                    </button>
                    {!isChCollapsed && (
                      <div className="space-y-1 p-1">
                        {ch.items.map(({ pnl, idx }: any, sIdx: number) => (
                          <button
                            key={pnl.id}
                            type="button"
                            onClick={() => setActivePanelIdx(idx)}
                            className={`flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left text-[11px] transition ${
                              idx === activePanelIdx
                                ? "border-teal-500/60 bg-teal-500/15 text-teal-100"
                                : "border-slate-800/70 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                            }`}
                          >
                            <span className="min-w-0 truncate font-medium">
                              <span className="mr-1 font-mono text-[9.5px] text-amber-400">
                                S{sIdx + 1}
                              </span>
                              {pnl.title}
                              {comicTranslations[`${activeLangKey}::${pnl.id}`] && (
                                <span className="ml-1 text-[9.5px] text-emerald-400" title={bn ? "অনূদিত ও সেভড" : "Translated & saved"}>✓</span>
                              )}
                            </span>
                            {comicPanels.length > 1 && (
                              <Trash2
                                className="ml-1.5 h-3 w-3 shrink-0 text-slate-500 hover:text-rose-400"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleDeletePanel(pnl.id);
                                }}
                              />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Panel Editor */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-4">
            {activePanel && (
              <>
                <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span className="shrink-0 whitespace-nowrap rounded-md bg-amber-500/15 px-1.5 py-1 text-[10.5px] font-bold text-amber-300">
                    {bn ? `প্যানেল #${activePanel.panelNumber}` : `P#${activePanel.panelNumber}`}
                  </span>
                  <div className="ml-auto flex shrink-0 flex-nowrap items-center gap-1">
                    <button
                      type="button"
                      disabled={translatingPanelId === activePanel.id}
                      onClick={() => void handleTranslateActivePanel()}
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition disabled:opacity-50 ${
                        activePanelHasSavedTranslation
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                          : "border-cyan-500/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                      }`}
                      title={
                        bn
                          ? `এই প্যানেলের টাইটেল ও সব বাবল নির্বাচিত ভাষায় অনুবাদ ও সেভ করুন → 06_storybook_flipbook/${activeLangKey}/`
                          : `Translate & save this panel's title and all bubbles → 06_storybook_flipbook/${activeLangKey}/`
                      }
                    >
                      <Globe className="h-3 w-3 shrink-0" />
                      {translatingPanelId === activePanel.id
                        ? "..."
                        : activePanelHasSavedTranslation
                        ? bn ? "✓ সেভড" : "✓ Saved"
                        : bn ? "অনুবাদ" : "Translate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveActivePanelTranslation(false)}
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition ${
                        panelSaveFlashId === activePanel.id
                          ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-200"
                          : "border-slate-600 bg-slate-800/80 text-slate-200 hover:border-amber-500/50 hover:text-amber-200"
                      }`}
                      title={
                        bn
                          ? `এই কমিক প্যানেল ও অনুবাদ সেভ করুন → 06_storybook_flipbook/${activeLangKey}/`
                          : `Save this comic panel & translation → 06_storybook_flipbook/${activeLangKey}/`
                      }
                    >
                      {panelSaveFlashId === activePanel.id ? (
                        <Check className="h-3 w-3 shrink-0" />
                      ) : (
                        <Save className="h-3 w-3 shrink-0" />
                      )}
                      {panelSaveFlashId === activePanel.id ? (bn ? "সেভড" : "Saved") : (bn ? "সেভ" : "Save")}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleGenerateComicPanelWithLlm()}
                      disabled={busy}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500 px-2 py-1 text-[10.5px] font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                      title={bn ? "LLM দিয়ে এই কমিক প্যানেল তৈরি করুন" : "Auto-generate this comic panel with LLM"}
                    >
                      {busy ? <Loader2 className="h-3 w-3 animate-spin shrink-0" /> : <Sparkles className="h-3 w-3 shrink-0" />}
                      {bn ? "AI" : "AI"}
                    </button>
                  </div>
                </div>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn ? "প্যানেল শিরোনাম" : "Panel Title"}
                  <input
                    type="text"
                    value={activePanel.title}
                    onChange={(e) => handleUpdatePanel(activePanel.id, { title: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn ? "ব্যাকগ্রাউন্ড থিম" : "Panel Backdrop Theme"}
                  <select
                    value={activePanel.bgGradient}
                    onChange={(e) => handleUpdatePanel(activePanel.id, { bgGradient: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  >
                    {BG_THEMES.map((t) => (
                      <option key={t.id} value={t.cls}>{t.label}</option>
                    ))}
                  </select>
                </label>

                {/* Bubble quick add buttons */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleAddBubble("speech")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-teal-500/50"
                    >
                      <MessageSquare className="h-3 w-3 text-teal-400" /> Speech
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble("thought")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-cyan-500/50"
                    >
                      <Cloud className="h-3 w-3 text-cyan-400" /> Thought
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble("caption")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-amber-500/50"
                    >
                      <FileText className="h-3 w-3 text-amber-400" /> Caption
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddBubble("shout")}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-slate-200 hover:border-rose-500/50"
                    >
                      <Zap className="h-3 w-3 text-rose-400" /> SFX / Shout
                    </button>
                  </div>

                  <div className="max-h-[200px] space-y-2 overflow-y-auto pr-1">
                    {activePanel.bubbles.map((b: any) => (
                      <div key={b.id} className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-teal-400">
                            {b.style}
                            <span className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] font-medium text-slate-300">
                              {Math.round(b.x)}%, {Math.round(b.y)}%
                            </span>
                          </span>
                          <Trash2
                            className="h-3.5 w-3.5 cursor-pointer text-slate-500 hover:text-rose-400"
                            onClick={() => void handleDeleteBubble(b.id)}
                          />
                        </div>
                        <input
                          type="text"
                          value={b.text}
                          onChange={(e) => handleUpdateBubble(b.id, { text: e.target.value })}
                          className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                        />
                        <div className="flex flex-wrap gap-1">
                          {BUBBLE_POSITIONS.map((pos) => (
                            <button
                              key={pos.label}
                              type="button"
                              onClick={() => handleUpdateBubble(b.id, { x: pos.x, y: pos.y })}
                              className={`rounded px-1.5 py-0.5 text-[9.5px] ${
                                b.x === pos.x && b.y === pos.y
                                  ? "bg-teal-500 text-slate-950 font-bold"
                                  : "bg-slate-800 text-slate-400 hover:text-white"
                              }`}
                            >
                              {pos.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Collapsible English Art Prompt (NO text baked in image) */}
                <div className="rounded-lg border border-slate-800 bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => setShowPanelPrompt((v: any) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-amber-400" />
                      {bn ? "প্যানেল আর্ট প্রম্পট (ইংরেজি · no text)" : "English Art Prompt (no text)"}
                    </span>
                    <span className="text-[10px] text-slate-400">{showPanelPrompt ? "▲" : "▼"}</span>
                  </button>
                  {showPanelPrompt && (
                    <div className="space-y-2 border-t border-slate-800 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                          {bn ? "মডেল:" : "Model:"}
                        </span>
                        <select
                          value={activeImageProvider?.id || ""}
                          onChange={(e) => handleSelectImageProvider(e.target.value)}
                          disabled={enabledImageProviders.length === 0}
                          className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-medium text-amber-200 focus:border-amber-400 focus:outline-none disabled:opacity-50"
                        >
                          {enabledImageProviders.length === 0 ? (
                            <option value="">
                              {bn ? "API Hub-এ Image প্রোভাইডার চালু করুন" : "Enable an Image provider in API Hub"}
                            </option>
                          ) : (
                            enabledImageProviders.map((prov: any) => (
                              <option key={prov.id} value={prov.id}>
                                {prov.name} — {prov.model}
                              </option>
                            ))
                          )}
                        </select>
                        <button
                          type="button"
                          onClick={handlePullStoryBookPromptIntoPanel}
                          className="shrink-0 whitespace-nowrap rounded border border-teal-500/40 bg-teal-500/15 px-2 py-1 text-[10px] font-semibold text-teal-200 hover:bg-teal-500/25"
                          title={
                            bn
                              ? "স্টোরিবুকে সেভ থাকা এই শটের ইমেজ প্রম্পট এখানে আনুন"
                              : "Pull this shot's saved image prompt from Story Book"
                          }
                        >
                          {bn ? "↙ স্টোরিবুক প্রম্পট" : "↙ Story Prompt"}
                        </button>
                      </div>
                      <textarea
                        rows={4}
                        value={activePanel.scenePrompt}
                        onChange={(e) => handleUpdatePanel(activePanel.id, { scenePrompt: e.target.value })}
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-[11px] text-slate-200"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleGenerateArtwork("panel")}
                          disabled={busy}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-amber-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 disabled:opacity-60"
                        >
                          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                          {bn ? "আর্ট জেনারেট" : "Generate Art"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveShotPrompt("panel", activePanel.id)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-semibold transition ${
                            promptSaveFlashKey === `panel:${activePanel.id}`
                              ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-200"
                              : "border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-500/50"
                          }`}
                        >
                          {promptSaveFlashKey === `panel:${activePanel.id}` ? <Check className="h-3 w-3" /> : <Save className="h-3 w-3" />}
                          {promptSaveFlashKey === `panel:${activePanel.id}` ? (bn ? "সেভড" : "Saved") : (bn ? "সেভ" : "Save")}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText("pnl-prompt", activePanel.scenePrompt)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1.5 text-[11px] text-slate-300"
                        >
                          {copiedId === "pnl-prompt" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          {bn ? "কপি" : "Copy"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* External Panel Image Upload / Attach */}
                <label className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/50">
                  <Upload className="h-3.5 w-3.5 text-amber-400" />
                  {bn ? "প্যানেল ছবি আপলোড / অ্যাটাচ" : "Attach External Panel Image"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleUploadImageFile("panel", activePanel.id, e.target.files?.[0] || null);
                      e.target.value = "";
                    }}
                  />
                </label>
              </>
            )}
          </div>

          {/* Right Single-Slide Comic Book Page Preview */}
          <div className="book-preview-sheet flex flex-col justify-between space-y-3 rounded-2xl border p-5 shadow-inner lg:col-span-5">
            {activePanel && (() => {
              const img = panelImages[activePanel.id] || findFallbackImage(activePanelIdx, activePanel);
              return (
                <>
                  <div className="book-sheet-meta flex items-center justify-between gap-2 border-b pb-2 text-[11px] font-bold uppercase tracking-widest">
                    <span className="truncate">
                      {activePanel.chapterNumber
                        ? `${bn ? "অধ্যায়" : "CH"} ${activePanel.chapterNumber}: ${resolveSceneChapterTitle(activePanel.chapterNumber, activePanel.chapterTitle)}${activePanel.shotLabel ? ` · ${activePanel.shotLabel}` : ""}`
                        : (audience.productName || (bn ? "কমিক বুক" : "Comic Book"))}
                    </span>
                    <span className="shrink-0 font-mono">
                      {activePanelIdx + 1} / {comicPanels.length}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div
                      ref={comicCanvasRef}
                      className={`relative aspect-[4/3] w-full overflow-hidden rounded-md border-[4px] border-black bg-gradient-to-br shadow-lg select-none ${
                        activePanel.bgGradient || BG_THEMES[0].cls
                      }`}
                    >
                      {img && (
                        <img
                          src={img}
                          alt={activePanel.title}
                          draggable={false}
                          className="h-full w-full select-none object-cover"
                        />
                      )}
                      <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/85 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                        {activePanel.title}
                      </span>

                      {activePanel.bubbles.map((b: any) => {
                        const isDragging = draggingBubbleId === b.id;
                        return (
                          <div
                            key={b.id}
                            onPointerDown={(e) => handleBubblePointerDown(e, b.id)}
                            onPointerMove={(e) => handleBubblePointerMove(e, b.id)}
                            onPointerUp={(e) => handleBubblePointerUp(e, b.id)}
                            onPointerCancel={(e) => handleBubblePointerUp(e, b.id)}
                            style={{
                              left: `${b.x}%`,
                              top: `${b.y}%`,
                              transform: b.style === "shout"
                                ? "translate(-50%, -50%) rotate(-4deg)"
                                : "translate(-50%, -50%)",
                              zIndex: isDragging ? 30 : 10,
                            }}
                            title={bn ? "ড্র্যাগ করে বাবল সরান" : "Drag to reposition bubble"}
                            className={`absolute max-w-[82%] cursor-grab touch-none select-none px-3 py-1.5 text-center text-xs font-bold leading-snug shadow-md transition-shadow hover:ring-2 hover:ring-teal-400/80 active:cursor-grabbing ${
                              isDragging ? "ring-2 ring-amber-400 shadow-xl" : ""
                            } ${
                              b.style === "caption"
                                ? "border-2 border-black bg-amber-200 text-black"
                                : b.style === "shout"
                                ? "border-2 border-black bg-rose-500 text-base font-black uppercase tracking-wide text-yellow-200"
                                : b.style === "thought"
                                ? "rounded-full border-2 border-dashed border-slate-700 bg-white/95 italic text-slate-900"
                                : "rounded-2xl border-2 border-black bg-white text-black"
                            }`}
                          >
                            {b.text}
                            {isDragging && (
                              <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/85 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-amber-300">
                                {Math.round(b.x)}%, {Math.round(b.y)}%
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <p className="no-print text-center text-[10px] opacity-65">
                      {bn
                        ? "যেকোনো বাবলে ধরে ড্র্যাগ করে পছন্দমতো জায়গায় বসান (অটো-সেভ হবে)"
                        : "Drag any bubble directly on the panel to reposition (auto-saves)"}
                    </p>
                  </div>

                  <div className="book-sheet-footer no-print flex items-center justify-between border-t pt-3">
                    <button
                      type="button"
                      disabled={activePanelIdx === 0}
                      onClick={() => setActivePanelIdx((i: any) => Math.max(0, i - 1))}
                      className="book-sheet-btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      {bn ? "আগের স্লাইড" : "Prev"}
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText("pnl-prompt-bar", activePanel.scenePrompt)}
                      className="book-sheet-btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                    >
                      {copiedId === "pnl-prompt-bar" ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                      {bn ? "প্রম্পট কপি" : "Copy Prompt"}
                    </button>
                    <button
                      type="button"
                      disabled={activePanelIdx >= comicPanels.length - 1}
                      onClick={() => setActivePanelIdx((i: any) => Math.min(comicPanels.length - 1, i + 1))}
                      className="book-sheet-btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
                    >
                      {bn ? "পরের স্লাইড" : "Next"}
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </>
  );
};
