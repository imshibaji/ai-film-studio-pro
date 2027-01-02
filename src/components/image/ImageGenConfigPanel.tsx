import React from "react";
import { loadImageDefaults } from "../../utils/imageDefaults";
import { Sliders } from "lucide-react";

export const ImageGenConfigPanel: React.FC<any> = ({
    assets,
    bibleCharLookOptions,
    bn,
    genMode,
    handleRefImageUpload,
    imgConfig,
    imgPositiveCues,
    refImageDataUrl,
    refImageLabel,
    refStrength,
    setCustomPrompt,
    setGenMode,
    setImgConfig,
    setImgPositiveCues,
    setRefImageDataUrl,
    setRefImageLabel,
    setAspectRatio,
    setRefStrength,
    setShowImageConfig,
    showImageConfig,
}) => {
  return (
    <>
          {/* Collapsible Image Generation Configuration */}
          <div className="rounded-lg border border-slate-800 bg-slate-950/60">
            <button
              type="button"
              onClick={() => setShowImageConfig((v: any) => !v)}
              className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300 hover:text-teal-300"
            >
              <span className="inline-flex items-center gap-1.5">
                <Sliders className="h-3.5 w-3.5 text-teal-400" />
                {bn ? "ইমেজ জেনারেশন কনফিগারেশন" : "Image Generation Config"}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {imgConfig.size} · {imgConfig.steps} steps · CFG {imgConfig.cfgScale} {showImageConfig ? "▲" : "▼"}
              </span>
            </button>
            {showImageConfig && (
              <div className="space-y-2.5 border-t border-slate-800 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5">
                  <span className="text-[10px] text-slate-300">
                    {bn ? "লোকাল সেটিংস অগ্রাধিকার পাচ্ছে (Global শুধু ইচ্ছা করলে)" : "Local settings take priority (Global applies only on demand)"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const d = loadImageDefaults();
                        setImgConfig((c: any) => ({ ...c, negativePrompt: d.negativePrompt || c.negativePrompt }));
                        if (d.positiveSuffix.trim()) setImgPositiveCues(d.positiveSuffix);
                      }}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] text-teal-300 hover:bg-slate-700"
                    >
                      {bn ? "Global প্রম্পট আনো" : "Pull Global Prompts"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const d = loadImageDefaults();
                        setImgConfig((c: any) => ({ ...c, size: d.size, steps: d.steps, cfgScale: d.cfgScale, seed: d.seed, quality: d.quality, negativePrompt: d.negativePrompt || c.negativePrompt }));
                        if (setAspectRatio) {
                          if (d.size === "1280x720" || d.size === "1024x576" || d.size === "1216x704") setAspectRatio("16:9");
                          else if (d.size === "720x1280") setAspectRatio("9:16");
                          else if (d.size === "896x1120" || d.size === "768x1024" || d.size === "832x1216") setAspectRatio("4:5");
                          else if (d.size === "1024x1024" || d.size === "512x512") setAspectRatio("1:1");
                        }
                        if (d.positiveSuffix.trim()) setImgPositiveCues(d.positiveSuffix);
                      }}
                      className="rounded border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 text-[10px] text-teal-200 hover:bg-teal-500/20"
                    >
                      {bn ? "সব Global ওভাররাইট" : "Apply All Global"}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <label className="text-[10px] text-slate-400">
                    {bn ? "সাইজ" : "Resolution"}
                    <select
                      value={imgConfig.size}
                      onChange={(e) => {
                        const sz = e.target.value;
                        setImgConfig((c: any) => ({ ...c, size: sz }));
                        if (setAspectRatio) {
                          if (sz === "1280x720" || sz === "1024x576" || sz === "1216x704") setAspectRatio("16:9");
                          else if (sz === "720x1280") setAspectRatio("9:16");
                          else if (sz === "896x1120" || sz === "768x1024" || sz === "832x1216") setAspectRatio("4:5");
                          else if (sz === "1024x1024" || sz === "512x512") setAspectRatio("1:1");
                        }
                      }}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    >
                      <option value="1280x720">1280x720 (16:9 HD)</option>
                      <option value="1216x704">1216x704 (SDXL 16:9)</option>
                      <option value="1024x576">1024x576 (16:9)</option>
                      <option value="720x1280">720x1280 (9:16)</option>
                      <option value="896x1120">896x1120 (4:5)</option>
                      <option value="768x1024">768x1024 (Portrait 3:4)</option>
                      <option value="832x1216">832x1216 (SDXL Portrait)</option>
                      <option value="1024x1024">1024x1024 (1:1)</option>
                      <option value="512x512">512x512 (Fast 1:1)</option>
                    </select>
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Steps
                    <input
                      type="number"
                      min={1}
                      max={80}
                      value={imgConfig.steps}
                      onChange={(e) => setImgConfig((c: any) => ({ ...c, steps: Math.max(1, Number(e.target.value) || 20) }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    CFG Scale
                    <input
                      type="number"
                      min={1}
                      max={20}
                      step={0.5}
                      value={imgConfig.cfgScale}
                      onChange={(e) => setImgConfig((c: any) => ({ ...c, cfgScale: Math.max(1, Number(e.target.value) || 6.5) }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                  <label className="text-[10px] text-slate-400">
                    Seed
                    <input
                      type="text"
                      placeholder="random"
                      value={imgConfig.seed}
                      onChange={(e) => setImgConfig((c: any) => ({ ...c, seed: e.target.value.replace(/[^0-9]/g, "") }))}
                      className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                    />
                  </label>
                </div>
                <label className="block text-[10px] text-slate-400">
                  {bn ? "নেগেটিভ প্রম্পট (কী বাদ দেবেন)" : "Negative Prompt (Exclude Artifacts)"}
                  <input
                    type="text"
                    value={imgConfig.negativePrompt}
                    onChange={(e) => setImgConfig((c: any) => ({ ...c, negativePrompt: e.target.value }))}
                    className="mt-0.5 w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-slate-200"
                  />
                </label>
                <label className="block text-[10px] text-emerald-300">
                  {bn ? "পজিটিভ ইমেজ/গ্রাফিক্স কোয়ালিটি পয়েন্টস (কাস্টমাইজ করা যাবে)" : "Positive Image / Graphics Quality Cues (customizable)"}
                  <input
                    type="text"
                    value={imgPositiveCues}
                    onChange={(e) => setImgPositiveCues(e.target.value)}
                    className="mt-0.5 w-full rounded border border-emerald-500/35 bg-slate-950 px-2 py-1 text-[11px] text-emerald-100"
                  />
                </label>
              </div>
            )}
          </div>

          {/* Generation Mode & Optional Reference Image (Text-to-Image / Image-to-Image with Prompt) */}
          <div className="space-y-2 rounded-xl border border-indigo-500/30 bg-indigo-950/15 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[10.5px] font-bold">
                <button
                  type="button"
                  onClick={() => setGenMode("txt2img")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    genMode === "txt2img"
                      ? "bg-teal-500 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {bn ? "টেক্সট → ইমেজ" : "Text → Image"}
                </button>
                <button
                  type="button"
                  onClick={() => setGenMode("img2img")}
                  className={`rounded-md px-2.5 py-1 transition ${
                    genMode === "img2img"
                      ? "bg-indigo-500 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {bn ? "ইমেজ → ইমেজ + প্রম্পট (Ref)" : "Image → Image + Prompt"}
                </button>
              </div>
              {bibleCharLookOptions.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setCustomPrompt((prev: any) =>
                      prev.trim() ? `${prev.trim()} ${e.target.value}` : e.target.value
                    );
                  }}
                  className="max-w-[210px] rounded-md border border-fuchsia-500/40 bg-slate-950 px-2 py-1 text-[10.5px] font-semibold text-fuchsia-200 focus:border-fuchsia-400 focus:outline-none"
                  title={
                    bn
                      ? "ক্যারেক্টারের ফেস লক ও লুক ভ্যারিয়েন্ট প্রম্পটে যোগ করুন"
                      : "Inject Character Identity Lock + Look Variant into prompt"
                  }
                >
                  <option value="">
                    {bn ? "+ ক্যারেক্টার লুক যোগ..." : "+ Add Character Look..."}
                  </option>
                  {bibleCharLookOptions.map((opt: any, oi: number) => (
                    <option key={oi} value={opt.promptText}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {genMode === "img2img" && (
              <div className="flex flex-wrap items-center gap-2.5 border-t border-indigo-500/20 pt-2">
                {refImageDataUrl ? (
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-indigo-400/50 bg-slate-950">
                    <img
                      src={refImageDataUrl}
                      alt="Reference"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-600 bg-slate-950 text-[9px] text-slate-400">
                    {bn ? "কোনো Ref নেই" : "No Ref"}
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <label className="cursor-pointer rounded-md border border-indigo-400/50 bg-indigo-500/20 px-2 py-1 text-[10.5px] font-semibold text-indigo-100 hover:bg-indigo-500/30">
                      {bn ? "রেফারেন্স ইমেজ আপলোড" : "Upload Ref Image"}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleRefImageUpload(e.target.files?.[0] || null)}
                      />
                    </label>
                    {assets.some((a: any) => Boolean(a.imageUrl)) && (
                      <select
                        value=""
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const found = assets.find((a: any) => a.id === e.target.value);
                          if (found?.imageUrl) {
                            setRefImageDataUrl(found.imageUrl);
                            setRefImageLabel(found.headline || found.id);
                          }
                        }}
                        className="max-w-[165px] rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[10.5px] text-slate-200"
                      >
                        <option value="">
                          {bn ? "লাইব্রেরি থেকে নিন..." : "Pick from Library..."}
                        </option>
                        {assets
                          .filter((a: any) => Boolean(a.imageUrl))
                          .slice(0, 30)
                          .map((a: any) => (
                            <option key={a.id} value={a.id}>
                              {a.headline || a.assetCategory || "Asset"}
                            </option>
                          ))}
                      </select>
                    )}
                    {refImageDataUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefImageDataUrl("");
                          setRefImageLabel("");
                        }}
                        className="rounded-md border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20"
                      >
                        {bn ? "বাদ দিন" : "Clear"}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-slate-300">
                    <span>
                      {bn ? "Strength (পরিবর্তনের মাত্রা):" : "Strength:"}{" "}
                      <strong className="text-indigo-200">{refStrength.toFixed(2)}</strong>
                    </span>
                    <input
                      type="range"
                      min={0.25}
                      max={0.9}
                      step={0.05}
                      value={refStrength}
                      onChange={(e) => setRefStrength(Number(e.target.value))}
                      className="h-1.5 w-28 accent-indigo-400"
                    />
                    {refImageLabel && (
                      <span className="truncate text-slate-400">{refImageLabel}</span>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

    </>
  );
};
