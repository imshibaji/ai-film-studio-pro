import React from "react";
import { AlertCircle, CheckCircle2, Download, FileJson, Globe, Loader2, Upload } from "lucide-react";
import { Currency } from "../../types/studio";
import { formatRateLabel } from "../../utils/currency";
import { categoryLabel, ParsedImportProvider } from "./customApiPresets";

export interface CustomApiImportTabProps {
  bn: boolean;
  currency: Currency;
  manifestUrl: string;
  setManifestUrl: (v: string) => void;
  manifestText: string;
  setManifestText: (v: string) => void;
  importApiKey: string;
  setImportApiKey: (v: string) => void;
  importStatus: { phase: "idle" | "loading" | "ready" | "error"; message: string };
  parsedImports: ParsedImportProvider[];
  setParsedImports: React.Dispatch<React.SetStateAction<ParsedImportProvider[]>>;
  handleLoadReferenceTemplate: () => void;
  handleUploadJsonFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleFetchManifestUrl: () => void;
  handleParseManifestText: () => void;
}

export const CustomApiImportTab: React.FC<CustomApiImportTabProps> = ({
  bn,
  currency,
  manifestUrl,
  setManifestUrl,
  manifestText,
  setManifestText,
  importApiKey,
  setImportApiKey,
  importStatus,
  parsedImports,
  setParsedImports,
  handleLoadReferenceTemplate,
  handleUploadJsonFile,
  handleFetchManifestUrl,
  handleParseManifestText,
}) => {
  return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3">
                <p className="max-w-xl text-xs text-slate-300">
                  {bn
                    ? "যেকোনো মাল্টি-সার্ভিস হাব (যেমন Free LLM API অ্যাপ) থেকে Text, Image, Video, Voice ও Music প্রোভাইডার, মডেল এবং প্রাইস প্ল্যান এক ক্লিকে ইমপোর্ট করুন।"
                    : "Import Text, Image, Video, Voice & Music providers, models, and pricing plans from any multi-service hub (e.g., Free LLM API app) or /models JSON dump in one click."}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadReferenceTemplate}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {bn ? "Free LLM API রেফারেন্স লোড" : "Load Free LLM API Reference"}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/60">
                    <Upload className="h-3.5 w-3.5" />
                    {bn ? ".JSON আপলোড" : "Upload .JSON"}
                    <input type="file" accept=".json,application/json" onChange={handleUploadJsonFile} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "রিমোট JSON / Manifest URL (ঐচ্ছিক)" : "Remote JSON / Manifest URL (Optional)"}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={manifestUrl}
                      onChange={(e) => setManifestUrl(e.target.value)}
                      placeholder="https://api.example.com/v1/models"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleFetchManifestUrl}
                      disabled={importStatus.phase === "loading"}
                      className="shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      {bn ? "ফেচ" : "Fetch"}
                    </button>
                  </div>
                </div>
                <div className="sm:col-span-6">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    {bn ? "শেয়ার্ড API Key (ঐচ্ছিক)" : "Shared API Key (Optional)"}
                  </label>
                  <input
                    type="password"
                    value={importApiKey}
                    onChange={(e) => setImportApiKey(e.target.value)}
                    placeholder="Applied to all imported services"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-300">
                    {bn ? "JSON ম্যানিফেস্ট বা /models রেসপন্স পেস্ট করুন" : "Paste Hub Manifest JSON or /models Response"}
                  </label>
                  <button
                    type="button"
                    onClick={handleParseManifestText}
                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-slate-700"
                  >
                    {bn ? "পার্স ও প্রিভিউ" : "Parse & Preview"}
                  </button>
                </div>
                <textarea
                  value={manifestText}
                  onChange={(e) => setManifestText(e.target.value)}
                  rows={7}
                  placeholder='{"hubName": "Free LLM API Hub", "services": [ ... ]}  OR  {"data": [{"id": "...", "type": "image", ...}]}'
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 font-mono text-[11px] text-slate-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              {importStatus.phase !== "idle" && (
                <div
                  className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                    importStatus.phase === "error"
                      ? "border-rose-500/30 bg-rose-500/10 text-rose-200"
                      : importStatus.phase === "ready"
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                      : "border-cyan-500/30 bg-cyan-500/10 text-cyan-200"
                  }`}
                >
                  {importStatus.phase === "error" ? (
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : importStatus.phase === "ready" ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
                  )}
                  <span>{importStatus.message}</span>
                </div>
              )}

              {parsedImports.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    {bn ? `ইমপোর্টের জন্য প্রস্তুত সার্ভিস (${parsedImports.filter((p) => p.selected).length}/${parsedImports.length})` : `Services Ready to Import (${parsedImports.filter((p) => p.selected).length}/${parsedImports.length})`}
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {parsedImports.map((item, idx) => (
                      <label
                        key={item.config.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                          item.selected
                            ? "border-cyan-500/50 bg-cyan-500/10"
                            : "border-slate-800 bg-slate-950/60 opacity-70"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) =>
                            setParsedImports((prev) =>
                              prev.map((p, i) =>
                                i === idx ? { ...p, selected: e.target.checked } : p
                              )
                            )
                          }
                          className="mt-0.5 h-4 w-4 rounded accent-cyan-500"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-100">{item.config.name}</span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[9.5px] uppercase text-cyan-300">
                              {categoryLabel(item.config.category, bn)}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                            {item.config.endpoint}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300">
                              {item.config.pricingPlanName || "Free"}
                            </span>
                            <span className="text-slate-400">
                              {item.config.customModels?.length || 0} {bn ? "টি মডেল" : "model(s)"}
                            </span>
                            <span className="font-mono text-amber-300">
                              {item.config.costPerUnitUsd === 0
                                ? "$0"
                                : formatRateLabel(item.config.costPerUnitUsd, item.config.unitLabel, currency)}
                            </span>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
  );
};
