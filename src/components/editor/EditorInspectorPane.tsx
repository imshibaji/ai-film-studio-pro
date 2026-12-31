import React from "react";
import { Trash2 } from "lucide-react";
import { t } from "../../utils/i18n";

export const EditorInspectorPane: React.FC<any> = ({
  clipEffectsMap,
  crf,
  deleteSelectedClip,
  fps,
  height,
  language,
  outputFile,
  selectedClip,
  setClipEffectsMap,
  setCrf,
  setFps,
  setHeight,
  setLeftLibTab,
  setOutputFile,
  setWidth,
  updateSelectedClip,
  width,
}) => {
  return (
    <>
        {/* Inspector */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 xl:col-span-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Inspector
            </span>
            {selectedClip && (
              <button
                type="button"
                onClick={deleteSelectedClip}
                className="text-slate-500 hover:text-rose-400"
                title="Delete selected clip"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {selectedClip ? (
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Clip Name</label>
                <input
                  type="text"
                  value={selectedClip.name}
                  onChange={(e) =>
                    updateSelectedClip({ name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">
                  Source File Path (for FFmpeg)
                </label>
                <input
                  type="text"
                  value={selectedClip.sourcePath}
                  onChange={(e) =>
                    updateSelectedClip({ sourcePath: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-teal-300"
                />
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">Start</label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={selectedClip.startSec}
                    onChange={(e) =>
                      updateSelectedClip({
                        startSec: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">Dur</label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.1}
                    value={selectedClip.durationSec}
                    onChange={(e) =>
                      updateSelectedClip({
                        durationSec: Math.max(0.5, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-slate-400">In</label>
                  <input
                    type="number"
                    min={0}
                    step={0.1}
                    value={selectedClip.sourceOffsetSec || 0}
                    onChange={(e) =>
                      updateSelectedClip({
                        sourceOffsetSec: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-100"
                  />
                </div>
              </div>
              {selectedClip.track === "T1" && (
                <div>
                  <label className="mb-1 block text-slate-400">
                    Overlay Text
                  </label>
                  <input
                    type="text"
                    value={selectedClip.overlayText || ""}
                    onChange={(e) =>
                      updateSelectedClip({ overlayText: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                  />
                </div>
              )}
              {(selectedClip.track === "A1" ||
                selectedClip.track === "A2" ||
                selectedClip.track === "A3" ||
                selectedClip.track === "V1") && (
                <div>
                  <label className="mb-1 flex justify-between text-slate-400">
                    <span>Volume</span>
                    <span>{selectedClip.volume}%</span>
                  </label>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={selectedClip.volume}
                    onChange={(e) =>
                      updateSelectedClip({ volume: Number(e.target.value) })
                    }
                    className="w-full accent-teal-400"
                  />
                </div>
              )}
              {(selectedClip.track === "V2" || selectedClip.kind === "image") && (
                <div>
                  <label className="mb-1 flex justify-between text-slate-400">
                    <span>Opacity</span>
                    <span>{selectedClip.opacity}%</span>
                  </label>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    value={selectedClip.opacity}
                    onChange={(e) =>
                      updateSelectedClip({ opacity: Number(e.target.value) })
                    }
                    className="w-full accent-teal-400"
                  />
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {language === "bn"
                ? "টাইমলাইনের যেকোনো ক্লিপ সিলেক্ট করে সময়, ভলিউম, ট্রিম বা টেক্সট পরিবর্তন করুন।"
                : "Select any clip on the timeline to inspect timing, source path, volume, or overlay text."}
            </p>
          )}

          {/* Applied Clip Effects Configuration (Inspector) */}
          {selectedClip && (
            <div className="border-t border-slate-800 pt-2.5">
              <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                <span>Applied Effects ({(clipEffectsMap[selectedClip.id] || []).length})</span>
                <button
                  type="button"
                  onClick={() => setLeftLibTab("effects")}
                  className="text-[10px] font-semibold text-teal-300 underline"
                >
                  + Add
                </button>
              </div>
              {(clipEffectsMap[selectedClip.id] || []).length === 0 ? (
                <p className="text-[10px] text-slate-500">
                  Drag an effect from Effects tab or click + Add.
                </p>
              ) : (
                <div className="max-h-36 space-y-1.5 overflow-y-auto pr-0.5">
                  {(clipEffectsMap[selectedClip.id] || []).map((afx: any) => (
                    <div key={afx.id} className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-[10px]">
                      <div className="flex items-center justify-between gap-1 font-semibold text-slate-200">
                        <span className="truncate">{afx.name}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setClipEffectsMap((prev: any) => ({
                              ...prev,
                              [selectedClip.id]: (prev[selectedClip.id] || []).filter((x: any) => x.id !== afx.id),
                            }))
                          }
                          className="text-slate-500 hover:text-rose-400"
                        >
                          ×
                        </button>
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[9.5px] text-slate-400">
                        <span>{afx.intensity}%</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={afx.intensity}
                          onChange={(e) =>
                            setClipEffectsMap((prev: any) => ({
                              ...prev,
                              [selectedClip.id]: (prev[selectedClip.id] || []).map((x: any) =>
                                x.id === afx.id ? { ...x, intensity: Number(e.target.value) } : x
                              ),
                            }))
                          }
                          className="flex-1 accent-amber-400"
                        />
                        <input
                          type="number"
                          step={0.1}
                          min={0.2}
                          max={3}
                          value={afx.durationSec}
                          onChange={(e) =>
                            setClipEffectsMap((prev: any) => ({
                              ...prev,
                              [selectedClip.id]: (prev[selectedClip.id] || []).map((x: any) =>
                                x.id === afx.id ? { ...x, durationSec: Number(e.target.value) || 0.5 } : x
                              ),
                            }))
                          }
                          className="w-11 rounded border border-slate-700 bg-slate-900 px-1 py-0.5 font-mono text-[9.5px] text-slate-200"
                          title="Duration (s)"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Export Settings */}
          <div className="space-y-2 border-t border-slate-800 pt-3 text-xs">
            <span className="block font-semibold text-slate-300">
              FFmpeg Export Profile
            </span>
            <input
              type="text"
              value={outputFile}
              onChange={(e) => setOutputFile(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-slate-200"
            />
            <div className="grid grid-cols-3 gap-1.5">
              <input
                type="number"
                value={width}
                onChange={(e) => setWidth(Number(e.target.value) || 1920)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px]"
                title="Width"
              />
              <input
                type="number"
                value={height}
                onChange={(e) => setHeight(Number(e.target.value) || 1080)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px]"
                title="Height"
              />
              <input
                type="number"
                value={fps}
                onChange={(e) => setFps(Number(e.target.value) || 30)}
                className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[11px]"
                title="FPS"
              />
            </div>
            <label className="flex items-center justify-between text-[11px] text-slate-400">
              <span>H.264 CRF</span>
              <input
                type="number"
                min={14}
                max={32}
                value={crf}
                onChange={(e) => setCrf(Number(e.target.value) || 20)}
                className="w-14 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 text-slate-100"
              />
            </label>
          </div>
        </div>
    </>
  );
};
