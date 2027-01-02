import { Image as ImageIcon } from "lucide-react";
import React from "react";
import { Globe, Plus, Trash2, Sparkles, Copy, Check, ChevronLeft, ChevronDown, ChevronRight, Loader2, RotateCcw, Save, Upload, Volume2 } from "lucide-react";
import { STORY_AUDIO_CUE_GROUPS } from "./bookPublisherHelpers";
import { Language } from "../../types/studio";

export const StoryBookMode: React.FC<any> = ({
  activeImageProvider,
  activeLangKey,
  activePage,
  activePageHasSavedTranslation,
  activePageIdx,
  audience,
  bn,
  busy,
  cartoonScenes,
  collapsedBookChapters,
  copiedId,
  copyText,
  decodingPageId,
  enabledImageProviders,
  findFallbackImage,
  groupedBookChapters,
  handleAddStoryPage,
  handleBuildChapterBookFromScenes,
  handleDecodeActivePagePrompts,
  handleDeleteStoryPage,
  handleDeleteStoryChapter,
  handleGenerateArtwork,
  handleGenerateStoryPageWithLlm,
  handleReloadActiveShotFromStory,
  handleSaveActivePageTranslation,
  handleSaveShotPrompt,
  handleSelectImageProvider,
  handleTranslateActivePage,
  handleTranslateChapter,
  handleUpdateStoryPage,
  handleUploadAudioFile,
  handleUploadImageFile,
  mode,
  pageAudios,
  pageImages,
  pageSaveFlashId,
  promptSaveFlashKey,
  promptTranslations,
  resolveSceneChapterTitle,
  resolvedBookLangName,
  savedTranslations,
  scenes,
  setActivePageIdx,
  setShowAudioCue,
  setShowPagePrompt,
  setShowPromptDecode,
  showAudioCue,
  showPagePrompt,
  showPromptDecode,
  storyBookFormat,
  toggleBookChapter,
  translatingAll,
  translatingPageId,
  updateStoryBookFormat,
}) => {
  return (
    <>
      {/* ==================== MODE 1: STORY BOOK ==================== */}
      {mode === "storybook" && (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* Left Page Index */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 lg:col-span-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {bn ? `পাতাগুলো (${cartoonScenes.length})` : `Pages (${cartoonScenes.length})`}
              </span>
              <button
                type="button"
                onClick={handleAddStoryPage}
                className="inline-flex items-center gap-1 rounded-md bg-teal-500/15 px-2 py-1 text-[11px] font-semibold text-teal-300 hover:bg-teal-500/25"
              >
                <Plus className="h-3 w-3" />
                {bn ? "পাতা" : "Add"}
              </button>
            </div>
            {/* Story Format Toggle: PDF Story Book vs Audio Story Book */}
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-[10.5px] font-semibold">
              <button
                type="button"
                onClick={() => updateStoryBookFormat("pdf")}
                className={`rounded-md py-1 transition ${
                  storyBookFormat === "pdf"
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {bn ? "PDF বুক" : "PDF Book"}
              </button>
              <button
                type="button"
                onClick={() => updateStoryBookFormat("audio")}
                className={`rounded-md py-1 transition ${
                  storyBookFormat === "audio"
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {bn ? "অডিও স্টোরি" : "Audio Story"}
              </button>
            </div>
            <button
              type="button"
              onClick={handleBuildChapterBookFromScenes}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-teal-500/50 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-bold text-teal-200 hover:bg-teal-500/25"
              title={
                bn
                  ? "Story Studio থেকে সব সিন ও শট চ্যাপ্টার আকারে সিঙ্ক করুন (সেভ করা অনুবাদ অক্ষত থাকবে)"
                  : "Sync all scenes & shots from Story Studio as chapters (keeps saved translations intact)"
              }
            >
              <RotateCcw className="h-3 w-3 shrink-0" />
              {bn ? "স্টোরি থেকে সব শট সিঙ্ক" : "Sync All Shots from Story"}
            </button>
            <div ref={(el) => { if (el && !el.dataset.scrollRestored) { el.dataset.scrollRestored = "1"; try { const y = Number(localStorage.getItem("afas_bp_book_list_scroll_v1") || 0); if (y > 0) requestAnimationFrame(() => { el.scrollTop = y; }); } catch {} } }} onScroll={(e) => { try { localStorage.setItem("afas_bp_book_list_scroll_v1", String((e.currentTarget as HTMLDivElement).scrollTop)); } catch {} }} className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
              {groupedBookChapters.map((ch: any) => {
                const isChCollapsed = Boolean(collapsedBookChapters[ch.chNo]);
                const chSavedCnt = ch.items.filter(({ pg }: any) =>
                  Boolean(savedTranslations[`${activeLangKey}::${pg.id}`])
                ).length;
                return (
                  <div
                    key={`bch-${ch.chNo}`}
                    className="overflow-hidden rounded-lg border border-slate-800/90 bg-slate-950/40"
                  >
                    <div
                      onClick={() => toggleBookChapter(ch.chNo)}
                      className="flex cursor-pointer items-center justify-between gap-1 bg-slate-900/75 px-2 py-1.5 hover:bg-slate-800/70"
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[10.5px] font-bold text-amber-200">
                        {isChCollapsed ? (
                          <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />
                        ) : (
                          <ChevronDown className="h-3 w-3 shrink-0 text-teal-400" />
                        )}
                        <span className="shrink-0 font-mono text-[9.5px] text-teal-300">
                          {ch.chNo > 0 ? `CH ${ch.chNo}` : "BOOK"}
                        </span>
                        <span className="truncate text-slate-200">{ch.chTitle}</span>
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] text-slate-300">
                          {chSavedCnt}/{ch.items.length}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteStoryChapter?.(
                              ch.chNo,
                              ch.chTitle,
                              ch.items.map((x: any) => x.pg.id)
                            );
                          }}
                          className="inline-flex items-center justify-center rounded border border-rose-500/35 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                          title={
                            bn
                              ? `এই অধ্যায়টি মুছে ফেলুন (পরে 'স্টোরি থেকে সব শট সিঙ্ক' করে ফিরিয়ে আনা যাবে)`
                              : `Delete this chapter (restore anytime via 'Sync All Shots from Story')`
                          }
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    {!isChCollapsed && (
                      <div className="space-y-1 p-1.5">
                        {ch.items.map(({ pg, idx }: any, sIdx: number) => {
                          const hasTr = Boolean(savedTranslations[`${activeLangKey}::${pg.id}`]);
                          return (
                            <button
                              key={pg.id}
                              type="button"
                              onClick={() => setActivePageIdx(idx)}
                              className={`flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left text-[11px] transition ${
                                idx === activePageIdx
                                  ? "border-teal-500/60 bg-teal-500/15 text-teal-100"
                                  : "border-slate-800/70 bg-slate-950/60 text-slate-300 hover:border-slate-700"
                              }`}
                            >
                              <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate font-medium">
                                <span className="shrink-0 font-mono text-[9.5px] text-teal-400">
                                  {pg.shotLabel ? `S${sIdx + 1}` : `P${idx + 1}`}
                                </span>
                                <span className="truncate">{pg.title}</span>
                                {hasTr && (
                                  <span className="shrink-0 text-[9px] text-emerald-400" title="Saved translation">
                                    ✓
                                  </span>
                                )}
                              </span>
                              {cartoonScenes.length > 1 && (
                                <Trash2
                                  className="ml-1.5 h-3 w-3 shrink-0 text-slate-500 hover:text-rose-400"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    void handleDeleteStoryPage(pg.id);
                                  }}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Center Editor */}
          <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 lg:col-span-4">
            {activePage ? (
              <>
                <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5">
                  <span
                    className="shrink-0 whitespace-nowrap rounded-md bg-teal-500/15 px-1.5 py-1 text-[10.5px] font-bold text-teal-300"
                    title={bn ? `পাতা ${activePageIdx + 1} এডিটর` : `Page ${activePageIdx + 1} Editor`}
                  >
                    {bn ? `পাতা ${activePageIdx + 1}` : `P${activePageIdx + 1}`}
                  </span>
                  <select
                    value={activePage.imagePlacement || "start"}
                    onChange={(e) =>
                      handleUpdateStoryPage(activePage.id, {
                        imagePlacement: e.target.value as "start" | "middle" | "end" | "none",
                      })
                    }
                    className="shrink-0 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-[10.5px] font-semibold text-slate-200 focus:border-teal-400 focus:outline-none"
                    title={bn ? "ছবির অবস্থান (শুরু / মাঝে / শেষ / বাদ)" : "Image placement (Start / Middle / End / Off)"}
                  >
                    <option value="start">{bn ? "ছবি: শুরু" : "Img: Start"}</option>
                    <option value="middle">{bn ? "ছবি: মাঝে" : "Img: Middle"}</option>
                    <option value="end">{bn ? "ছবি: শেষ" : "Img: End"}</option>
                    <option value="none">{bn ? "ছবি: বাদ" : "Img: Off"}</option>
                  </select>
                  <div className="ml-auto flex shrink-0 flex-nowrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleReloadActiveShotFromStory()}
                      className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 transition hover:border-amber-500/50 hover:text-amber-200"
                      title={
                        bn
                          ? "ভুল হলে Story Studio থেকে এই শটের মূল লেখা রিলোড করুন"
                          : "Reload original shot text from Story Studio"
                      }
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={translatingPageId === activePage.id || translatingAll}
                      onClick={() => void handleTranslateActivePage()}
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition disabled:opacity-50 ${
                        activePageHasSavedTranslation
                          ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-200"
                          : "border-cyan-500/45 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                      }`}
                      title={
                        bn
                          ? "শুধু এই শটের টাইটেল ও কন্টেন্ট নির্বাচিত ভাষায় অনুবাদ ও সেভ করুন"
                          : "Translate & save only this shot's title and content"
                      }
                    >
                      <Globe className="h-3 w-3 shrink-0" />
                      {translatingPageId === activePage.id
                        ? "..."
                        : activePageHasSavedTranslation
                        ? bn ? "✓ অনূদিত" : "✓ Saved"
                        : bn ? "অনুবাদ" : "Translate"}
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveActivePageTranslation}
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[10.5px] font-semibold transition ${
                        pageSaveFlashId === activePage.id
                          ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-200"
                          : "border-slate-600 bg-slate-800/80 text-slate-200 hover:border-teal-500/50 hover:text-teal-200"
                      }`}
                      title={
                        bn
                          ? `ম্যানুয়াল অনুবাদ/এডিট সেভ করুন (অটো-সেভ চালু আছে) · 06_storybook_flipbook/${activeLangKey}/`
                          : `Save manual edit/translation (auto-save enabled) · 06_storybook_flipbook/${activeLangKey}/`
                      }
                    >
                      {pageSaveFlashId === activePage.id ? (
                        <Check className="h-3 w-3 shrink-0" />
                      ) : (
                        <Save className="h-3 w-3 shrink-0" />
                      )}
                      {pageSaveFlashId === activePage.id
                        ? bn ? "সেভড" : "Saved"
                        : bn ? "সেভ" : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleGenerateStoryPageWithLlm()}
                      disabled={busy}
                      className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-teal-500 px-2 py-1 text-[10.5px] font-bold text-slate-950 hover:bg-teal-400 disabled:opacity-60"
                      title={bn ? "LLM দিয়ে এই পাতাটি নতুন করে লিখুন" : "Write / rewrite this page with LLM"}
                    >
                      {busy ? <Loader2 className="h-3 w-3 animate-spin shrink-0" /> : <Sparkles className="h-3 w-3 shrink-0" />}
                      {bn ? "AI" : "AI"}
                    </button>
                  </div>
                </div>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn ? "পাতা / অধ্যায়ের শিরোনাম" : "Chapter / Page Title"}
                  <input
                    type="text"
                    value={activePage.title}
                    onChange={(e) => handleUpdateStoryPage(activePage.id, { title: e.target.value }, true)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100"
                  />
                </label>

                <label className="block text-[10.5px] font-semibold text-slate-400">
                  {bn
                    ? "গল্পের প্যারাগ্রাফ (মূল ভাষায় — ব্যাকগ্রাউন্ড, প্রপস ও অ্যাকশন একসাথে)"
                    : "Story Paragraph (Native Language — setting, props, action & dialogue woven into prose)"}
                  <textarea
                    rows={9}
                    value={activePage.dialogue}
                    onChange={(e) => handleUpdateStoryPage(activePage.id, { dialogue: e.target.value }, true)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs leading-relaxed text-slate-100"
                  />
                </label>

                {/* Collapsible Hidden English Illustration Prompt */}
                <div className="rounded-lg border border-slate-800 bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => setShowPagePrompt((v: any) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ImageIcon className="h-3.5 w-3.5 text-teal-400" />
                      {bn ? "ইলাস্ট্রেশন প্রম্পট (ইংরেজি)" : "English Illustration Prompt"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {showPagePrompt ? "▲" : "▼"}
                    </span>
                  </button>
                  {showPagePrompt && (
                    <div className="space-y-2 border-t border-slate-800 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                          {bn ? "মডেল:" : "Model:"}
                        </span>
                        <select
                          value={activeImageProvider?.id || ""}
                          onChange={(e) => handleSelectImageProvider(e.target.value)}
                          disabled={enabledImageProviders.length === 0}
                          className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[10.5px] font-medium text-teal-200 focus:border-teal-400 focus:outline-none disabled:opacity-50"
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
                      </div>
                      <textarea
                        rows={4}
                        value={activePage.motionPrompt}
                        onChange={(e) =>
                          handleUpdateStoryPage(activePage.id, { motionPrompt: e.target.value })
                        }
                        className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-[11px] text-slate-200"
                      />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleGenerateArtwork("page")}
                          disabled={busy}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-teal-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-teal-200 hover:bg-teal-500/30 disabled:opacity-60"
                        >
                          {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                          {bn ? "ছবি জেনারেট" : "Generate Art"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSaveShotPrompt("page", activePage.id)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1.5 text-[11px] font-semibold transition ${
                            promptSaveFlashKey === `page:${activePage.id}`
                              ? "border-emerald-500/60 bg-emerald-500/20 text-emerald-200"
                              : "border-slate-700 bg-slate-900 text-slate-200 hover:border-teal-500/50"
                          }`}
                        >
                          {promptSaveFlashKey === `page:${activePage.id}` ? <Check className="h-3 w-3" /> : <Save className="h-3 w-3" />}
                          {promptSaveFlashKey === `page:${activePage.id}` ? (bn ? "সেভড" : "Saved") : (bn ? "সেভ" : "Save")}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyText("pg-prompt", activePage.motionPrompt)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1.5 text-[11px] text-slate-300"
                        >
                          {copiedId === "pg-prompt" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                          {bn ? "কপি" : "Copy"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>


                {/* Collapsible Prompt Explanation / Translation (OUTSIDE Story Body — NOT Printed) */}
                <div className="rounded-lg border border-cyan-500/30 bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => setShowPromptDecode((v: any) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-cyan-200"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Globe className="h-3.5 w-3.5 text-cyan-400" />
                      {bn
                        ? "ভিজ্যুয়াল, ইমেজ ও ভিডিও প্রম্পটের অনুবাদ (বইয়ে ছাপা হবে না)"
                        : "Prompt Translation & Decode (Not Printed)"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {showPromptDecode ? "▲" : "▼"}
                    </span>
                  </button>
                  {showPromptDecode && (
                    <div className="space-y-2 border-t border-slate-800 p-2.5">
                      <button
                        type="button"
                        disabled={decodingPageId === activePage.id}
                        onClick={() => void handleDecodeActivePagePrompts()}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-70"
                      >
                        {decodingPageId === activePage.id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Globe className="h-3 w-3" />
                        )}
                        {decodingPageId === activePage.id
                          ? bn ? "অনুবাদ হচ্ছে..." : "Translating..."
                          : bn ? `প্রম্পটগুলো ${resolvedBookLangName}-এ অনুবাদ করুন` : `Decode Prompts into ${resolvedBookLangName}`}
                      </button>
                      {(() => {
                        const decoded = promptTranslations[`${activeLangKey}::${activePage.id}`];
                        if (!decoded) {
                          return (
                            <p className="text-[10.5px] text-slate-400">
                              {bn
                                ? "উপরের বাটনে ক্লিক করে ভিজ্যুয়াল প্রেজেন্টেশন, ইমেজ প্রম্পট ও ভিডিও প্রম্পটে ঠিক কী বোঝানো হয়েছে তা নিজের ভাষায় দেখুন।"
                                : "Click above to translate & inspect what the visual description, image prompt, and video prompt actually depict."}
                            </p>
                          );
                        }
                        return (
                          <div className="space-y-2 text-[11px] leading-relaxed">
                            <div className="rounded border border-slate-800 bg-slate-900/80 p-2">
                              <div className="mb-0.5 text-[10px] font-bold uppercase text-teal-300">
                                {bn ? "ভিজ্যুয়াল প্রেজেন্টেশন অনুবাদ" : "Visual Presentation"}
                              </div>
                              <p className="text-slate-200">{decoded.visual || "—"}</p>
                            </div>
                            <div className="rounded border border-slate-800 bg-slate-900/80 p-2">
                              <div className="mb-0.5 text-[10px] font-bold uppercase text-amber-300">
                                {bn ? "ইমেজ জেনারেশন প্রম্পট অনুবাদ" : "Image Prompt Meaning"}
                              </div>
                              <p className="text-slate-200">{decoded.imagePrompt || "—"}</p>
                            </div>
                            <div className="rounded border border-slate-800 bg-slate-900/80 p-2">
                              <div className="mb-0.5 text-[10px] font-bold uppercase text-purple-300">
                                {bn ? "ভিডিও জেনারেশন প্রম্পট অনুবাদ" : "Video Prompt Meaning"}
                              </div>
                              <p className="text-slate-200">{decoded.videoPrompt || "—"}</p>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                {/* Optional Background Audio / Soundtrack Suggestion (NOT printed in final book PDF) */}
                <div className="rounded-lg border border-amber-500/25 bg-slate-950/70">
                  <button
                    type="button"
                    onClick={() => setShowAudioCue((v: any) => !v)}
                    className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-amber-200"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                      {bn
                        ? "অডিও / ব্যাকগ্রাউন্ড সাউন্ড সাজেশন (অপশনাল — বইতে প্রিন্ট হবে না)"
                        : "Audio / BGM Suggestion (Optional — Not Printed)"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {showAudioCue ? "▲" : "▼"}
                    </span>
                  </button>
                  {showAudioCue && (
                    <div className="space-y-2 border-t border-amber-500/20 p-2.5">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={activePage.audioCue || ""}
                          onChange={(e) =>
                            handleUpdateStoryPage(activePage.id, { audioCue: e.target.value })
                          }
                          placeholder={
                            bn
                              ? "যেমন: Soft rain on window, gentle acoustic piano..."
                              : "e.g. Soft rain on window, gentle acoustic piano..."
                          }
                          className="w-full min-w-0 rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-amber-100 focus:border-amber-400 focus:outline-none"
                        />
                        {activePage.audioCue && (
                          <button
                            type="button"
                            onClick={() => handleUpdateStoryPage(activePage.id, { audioCue: "" })}
                            className="shrink-0 rounded border border-slate-700 px-2 py-1.5 text-[10px] text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
                            title={bn ? "বাদ দিন" : "Clear suggestion"}
                          >
                            {bn ? "বাদ" : "Clear"}
                          </button>
                        )}
                      </div>
                      <select
                        value=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          handleUpdateStoryPage(activePage.id, { audioCue: e.target.value });
                          e.target.value = "";
                        }}
                        className="w-full rounded border border-amber-500/30 bg-slate-900 px-2 py-1 text-[10.5px] font-medium text-amber-200 focus:border-amber-400 focus:outline-none"
                      >
                        <option value="">
                          {bn
                            ? "ব্যাকগ্রাউন্ড সাউন্ড / BGM সাজেশন বেছে নিন..."
                            : "Pick background audio / BGM suggestion..."}
                        </option>
                        {STORY_AUDIO_CUE_GROUPS.map((grp) => (
                          <optgroup key={grp.labelEn} label={bn ? grp.labelBn : grp.labelEn}>
                            {grp.options.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {bn ? `${opt.bn} — ${opt.value}` : opt.value}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                      <p className="text-[10px] text-slate-400">
                        {bn
                          ? "এই নোটটি শুধু অডিও স্টোরি বুক তৈরির সময় রেফারেন্স হিসেবে থাকবে — PDF বইয়ের মূল লেখায় ছাপা হবে না।"
                          : "Kept as an optional studio cue for Audio Story Book production — never printed inside the PDF book body."}
                      </p>
                    </div>
                  )}
                </div>

                {/* External Media Attachments (Image & Audio Story Narration) */}
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-teal-500/50">
                    <Upload className="h-3.5 w-3.5 text-teal-400" />
                    {bn ? "ছবি আপলোড / অ্যাটাচ" : "Attach Image"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadImageFile("page", activePage.id, e.target.files?.[0] || null);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-500/50">
                    <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                    {bn ? "অডিও অ্যাটাচ" : "Attach Audio"}
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        handleUploadAudioFile(activePage.id, e.target.files?.[0] || null);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>
              </>
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">
                {bn ? "একটি নতুন পাতা যোগ করুন।" : "Add a page to begin."}
              </div>
            )}
          </div>

          {/* Right Live Story Book Page Spread Preview */}
          <div className="book-preview-sheet rounded-2xl border p-6 shadow-inner lg:col-span-5">
            {activePage && (
              <div className="flex h-full flex-col justify-between space-y-4">
                <div className="space-y-4">
                  <div className="book-sheet-meta flex items-center justify-between border-b pb-2 text-[11px] uppercase tracking-widest">
                    <span className="truncate">
                      {activePage.chapterNumber
                        ? `${bn ? "অধ্যায়" : "CH"} ${activePage.chapterNumber}: ${resolveSceneChapterTitle(activePage.chapterNumber, activePage.chapterTitle)}${activePage.shotLabel ? ` · ${activePage.shotLabel}` : ""}`
                        : (audience.productName || (bn ? "স্টোরি বুক" : "Story Book"))}
                    </span>
                    <span className="shrink-0 font-mono">
                      {activePageIdx + 1} / {cartoonScenes.length}
                    </span>
                  </div>

                  {storyBookFormat === "audio" && (
                    <div className="no-print flex items-center justify-between rounded-lg border border-amber-900/20 bg-amber-100/70 px-3 py-1.5 text-[10.5px] font-semibold text-amber-950">
                      <span className="inline-flex items-center gap-1.5">
                        <Volume2 className="h-3.5 w-3.5" />
                        {bn ? "অডিও স্টোরি বুক মোড (ছবি ছাড়া ন্যারেশন)" : "Audio Story Book Mode (Narration Focus — No Image)"}
                      </span>
                    </div>
                  )}

                  {storyBookFormat === "pdf" && (activePage.imagePlacement || "start") !== "none" && (
                    <div className="overflow-hidden rounded-xl border border-amber-900/20 bg-stone-900/10">
                      {pageImages[activePage.id] || findFallbackImage(activePageIdx, activePage) ? (
                        <img
                          src={pageImages[activePage.id] || findFallbackImage(activePageIdx, activePage)}
                          alt={activePage.title}
                          className="h-48 w-full object-cover"
                        />
                      ) : (
                        <div className="book-sheet-placeholder flex h-44 flex-col items-center justify-center gap-1">
                          <ImageIcon className="h-6 w-6 opacity-50" />
                          <span className="text-[11px]">
                            {bn ? "ইলাস্ট্রেশন ফ্রেম (অপশনাল)" : "Illustration Frame (Optional)"}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  <h2 className="book-sheet-title font-serif text-xl font-bold">
                    {activePage.title}
                  </h2>

                  <div className="book-sheet-body space-y-3 whitespace-pre-line font-serif text-[14.5px] leading-relaxed">
                    {activePage.dialogue}
                  </div>

                  {pageAudios[activePage.id] && (
                    <div className="rounded-lg border border-amber-900/25 bg-amber-100/70 p-2">
                      <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-semibold text-amber-950">
                        <Volume2 className="h-3.5 w-3.5" />
                        <span className="truncate">{pageAudios[activePage.id].name}</span>
                      </div>
                      <audio controls src={pageAudios[activePage.id].url} className="h-8 w-full" />
                    </div>
                  )}
                </div>

                <div className="book-sheet-footer no-print flex items-center justify-between border-t pt-3">
                  <button
                    type="button"
                    disabled={activePageIdx === 0}
                    onClick={() => setActivePageIdx((i: any) => Math.max(0, i - 1))}
                    className="book-sheet-btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    {bn ? "আগের পাতা" : "Prev"}
                  </button>
                  <button
                    type="button"
                    onClick={() => copyText("pg-prose", activePage.dialogue)}
                    className="book-sheet-btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold"
                  >
                    {copiedId === "pg-prose" ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                    {bn ? "গল্প কপি" : "Copy Text"}
                  </button>
                  <button
                    type="button"
                    disabled={activePageIdx >= cartoonScenes.length - 1}
                    onClick={() =>
                      setActivePageIdx((i: any) => Math.min(cartoonScenes.length - 1, i + 1))
                    }
                    className="book-sheet-btn inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold disabled:opacity-40"
                  >
                    {bn ? "পরের পাতা" : "Next"}
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
