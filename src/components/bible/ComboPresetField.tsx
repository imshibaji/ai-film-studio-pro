import React from "react";
import { PresetGroup } from "./biblePresets";

export function ComboPresetField({
  value,
  onChange,
  placeholder,
  selectLabel,
  groups,
  bn,
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder: string;
  selectLabel: string;
  groups: PresetGroup[];
  bn: boolean;
}) {
  const flatValues = groups.flatMap((g) => g.options.map((o) => o.value));
  return (
    <div className="min-w-0 space-y-1">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-w-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-teal-400 focus:outline-none"
      />
      <select
        value={flatValues.includes(value) ? value : ""}
        onChange={(e) => {
          if (!e.target.value) return;
          onChange(e.target.value);
        }}
        className="w-full min-w-0 rounded border border-teal-500/30 bg-slate-900/90 px-2 py-1 text-[10.5px] font-medium text-teal-200 focus:border-teal-400 focus:outline-none"
      >
        <option value="">{selectLabel}</option>
        {groups.map((grp) => (
          <optgroup key={grp.labelEn} label={bn ? grp.labelBn : grp.labelEn}>
            {grp.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {bn ? `${opt.bn} — ${opt.value}` : opt.value}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
