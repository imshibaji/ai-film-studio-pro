import { BookOpen } from "lucide-react";
import React from "react";
import { Globe, LayoutGrid, Printer, FileText, AlertCircle, CheckCircle2, Save } from "lucide-react";
import { BOOK_LANGUAGE_OPTIONS } from "./bookPublisherHelpers";

export const BookHeaderToolbar: React.FC<any> = ({
  activeLangKey,
  bn,
  bookLangCode,
  cartoonScenes,
  customBookLang,
  handleChangeCustomBookLang,
  handleSelectBookLang,
  handleTranslateAllPages,
  language,
  mode,
  onPrintPdf,
  savedCountForLang,
  setMode,
  statusMsg,
  translatingAll,
}) => {
  return (
    <>
      {/* Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-100">
            <BookOpen className="h-6 w-6 text-teal-400" />
            {bn ? "বুক পাবলিশার্স" : "Book Publishers"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            {bn
              ? "মূল ভাষায় প্যারাগ্রাফ স্টোরিবুক ও স্পিচ-বাবল কমিক বুক — পেছনে স্বয়ংক্রিয় ইংরেজি ইলাস্ট্রেশন প্রম্পট।"
              : "Publish paragraph-style Story Books and panel-based Comic Books in your story's native language with clean English art prompts."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-500/40 bg-slate-950 px-2.5 py-1"
            title={
              bn
                ? `বই ও কমিক লেখার ভাষা নির্বাচন করুন (ইমেজ প্রম্পট ইংরেজিতেই থাকবে) · সেভ ফোল্ডার: 06_storybook_flipbook/${activeLangKey}/`
                : `Select target book/comic language (illustration prompts stay English) · Save folder: 06_storybook_flipbook/${activeLangKey}/`
            }
          >
            <Globe className="h-3.5 w-3.5 shrink-0 text-teal-400" />
            <span className="hidden text-[10.5px] font-semibold uppercase tracking-wide text-slate-400 sm:inline">
              {bn ? "বইয়ের ভাষা:" : "Book Lang:"}
            </span>
            <select
              value={bookLangCode}
              onChange={(e) => handleSelectBookLang(e.target.value)}
              className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs font-semibold text-teal-200 focus:border-teal-400 focus:outline-none"
            >
              {BOOK_LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.label}
                </option>
              ))}
            </select>
            {bookLangCode === "custom" && (
              <input
                type="text"
                value={customBookLang}
                onChange={(e) => handleChangeCustomBookLang(e.target.value)}
                placeholder={bn ? "ভাষার নাম লিখুন..." : "Type language..."}
                className="w-32 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
              />
            )}
          </div>

          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-1">
            <button
              type="button"
              onClick={() => setMode("storybook")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "storybook"
                  ? "bg-teal-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              {bn ? "স্টোরি বুক (প্যারাগ্রাফ)" : "Story Book"}
            </button>
            <button
              type="button"
              onClick={() => setMode("comic")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === "comic"
                  ? "bg-teal-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {bn ? "কমিক বুক (প্যানেল)" : "Comic Book"}
            </button>
          </div>

          {mode === "storybook" && cartoonScenes.length > 0 && (
            <button
              type="button"
              disabled={translatingAll}
              onClick={() => void handleTranslateAllPages()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/45 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
              title={
                bn
                  ? "সব পাতার টাইটেল ও কন্টেন্ট নির্বাচিত ভাষায় অনুবাদ ও স্থায়ীভাবে সেভ করুন (সেভ থাকা পাতা স্কিপ করবে)"
                  : "Translate all untranslated page titles & content and persist them permanently"
              }
            >
              <Globe className="h-3.5 w-3.5" />
              {translatingAll
                ? bn ? "অনুবাদ হচ্ছে..." : "Translating..."
                : bn
                ? `সব অনুবাদ (${savedCountForLang}/${cartoonScenes.length})`
                : `Translate All (${savedCountForLang}/${cartoonScenes.length})`}
            </button>
          )}

          <button
            type="button"
            onClick={onPrintPdf}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-teal-500/50"
          >
            <Printer className="h-3.5 w-3.5 text-teal-400" />
            {bn ? "প্রিন্ট / PDF" : "Print / PDF"}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs ${
            statusMsg.kind === "ok"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/40 bg-rose-500/10 text-rose-200"
          }`}
        >
          {statusMsg.kind === "ok" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

    </>
  );
};
