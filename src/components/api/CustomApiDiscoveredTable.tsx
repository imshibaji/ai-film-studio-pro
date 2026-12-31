import { defaultUnitForCategory } from "../../utils/llm";
import React from "react";
import { Trash2 } from "lucide-react";
import { ApiCategory, Currency } from "../../types/studio";
import { formatRateLabel } from "../../utils/currency";
import { CATEGORY_OPTIONS, DiscoveredModelRow } from "./customApiPresets";

export interface CustomApiDiscoveredTableProps {
  bn: boolean;
  currency: Currency;
  discoveredModels: DiscoveredModelRow[];
  setDiscoveredModels: React.Dispatch<React.SetStateAction<DiscoveredModelRow[]>>;
}

export const CustomApiDiscoveredTable: React.FC<CustomApiDiscoveredTableProps> = ({
  bn,
  currency,
  discoveredModels,
  setDiscoveredModels,
}) => {
  return (
    <>
              {discoveredModels.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70">
                  <div className="max-h-56 overflow-y-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="sticky top-0 bg-slate-900 text-slate-400">
                        <tr>
                          <th className="w-8 px-2.5 py-2">
                            <input
                              type="checkbox"
                              checked={discoveredModels.every((m) => m.selected)}
                              onChange={(e) =>
                                setDiscoveredModels((prev) =>
                                  prev.map((m) => ({ ...m, selected: e.target.checked }))
                                )
                              }
                              className="h-3.5 w-3.5 rounded accent-teal-500"
                            />
                          </th>
                          <th className="px-2 py-2">{bn ? "মডেল আইডি / নাম" : "Model ID / Name"}</th>
                          <th className="px-2 py-2">{bn ? "ক্যাটাগরি" : "Category"}</th>
                          <th className="px-2 py-2">{bn ? "প্রাইস (USD)" : "Price (USD)"}</th>
                          <th className="px-2 py-2">{bn ? "ইউনিট" : "Unit"}</th>
                          <th className="px-2 py-2">{bn ? "টিয়ার" : "Tier"}</th>
                          <th className="w-8 px-2 py-2"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {discoveredModels.map((m, idx) => (
                          <tr key={`${m.id}-${idx}`} className="hover:bg-slate-900/50">
                            <td className="px-2.5 py-1.5">
                              <input
                                type="checkbox"
                                checked={m.selected}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, selected: e.target.checked } : r
                                    )
                                  )
                                }
                                className="h-3.5 w-3.5 rounded accent-teal-500"
                              />
                            </td>
                            <td className="px-2 py-1.5 font-mono text-slate-100">
                              <div>{m.id}</div>
                              {m.details && (
                                <div className="text-[10px] text-slate-500">{m.details}</div>
                              )}
                            </td>
                            <td className="px-2 py-1.5">
                              <select
                                value={m.category}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? {
                                            ...r,
                                            category: e.target.value as ApiCategory,
                                            unitLabel: defaultUnitForCategory(e.target.value as ApiCategory),
                                          }
                                        : r
                                    )
                                  )
                                }
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10.5px] text-teal-200"
                              >
                                {CATEGORY_OPTIONS.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.id}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="number"
                                min="0"
                                step="0.0001"
                                value={m.costPerUnitUsd}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, costPerUnitUsd: Math.max(0, Number(e.target.value) || 0) }
                                        : r
                                    )
                                  )
                                }
                                className="w-20 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10.5px] text-emerald-300"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="text"
                                value={m.unitLabel}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, unitLabel: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-20 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10.5px] text-slate-200"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <select
                                value={m.tier}
                                onChange={(e) =>
                                  setDiscoveredModels((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, tier: e.target.value as DiscoveredModelRow["tier"] }
                                        : r
                                    )
                                  )
                                }
                                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[10.5px] text-slate-200"
                              >
                                <option value="budget">budget</option>
                                <option value="balanced">balanced</option>
                                <option value="flagship">flagship</option>
                              </select>
                            </td>
                            <td className="px-2 py-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setDiscoveredModels((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-slate-500 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

    </>
  );
};
