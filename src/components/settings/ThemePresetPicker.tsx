import React, { useState } from "react";
import { Check, Moon, Sun } from "lucide-react";
import { ThemeMode } from "../../types/studio";
import {
  DAY_THEME_PRESETS,
  NIGHT_THEME_PRESETS,
  ThemePresetMeta,
  applyThemePreset,
  getSavedDayThemePreset,
  getSavedNightThemePreset,
  saveThemePresetForPolarity,
} from "../../utils/themeRegistry";

interface ThemePresetPickerProps {
  bn: boolean;
  theme: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
}

export const ThemePresetPicker: React.FC<ThemePresetPickerProps> = ({
  bn,
  theme,
  onChangeTheme,
}) => {
  const [dayPreset, setDayPreset] = useState<string>(() => getSavedDayThemePreset());
  const [nightPreset, setNightPreset] = useState<string>(() => getSavedNightThemePreset());

  const handleSelect = (preset: ThemePresetMeta) => {
    saveThemePresetForPolarity(preset.base, preset.id);
    if (preset.base === "light") {
      setDayPreset(preset.id);
      if (theme !== "light") onChangeTheme("light");
    } else {
      setNightPreset(preset.id);
      if (theme !== "dark") onChangeTheme("dark");
    }
    applyThemePreset(document.documentElement, preset.id);
  };

  const renderGrid = (presets: ThemePresetMeta[], activeId: string) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {presets.map((p) => {
        const isActive = activeId === p.id;
        return (
          <button
            key={p.id}
            type="button"
            data-theme={p.id}
            onClick={() => handleSelect(p)}
            className={`group flex flex-col gap-1.5 rounded-lg border bg-base-100 p-2 text-left text-base-content transition hover:scale-[1.01] ${
              isActive
                ? "border-primary ring-2 ring-primary/40"
                : "border-base-300 hover:border-primary/60"
            }`}
          >
            {/* Live DaisyUI v5 theme palette preview */}
            <div className="flex h-6 w-full items-center gap-1 rounded bg-base-200 px-1.5">
              <span className="h-3 w-3 rounded-full bg-primary" />
              <span className="h-3 w-3 rounded-full bg-secondary" />
              <span className="h-3 w-3 rounded-full bg-accent" />
              <span className="ml-auto h-3 w-3 rounded-full bg-neutral" />
            </div>

            <div className="flex items-center justify-between gap-1">
              <span className="truncate text-[11px] font-bold capitalize text-base-content">
                {p.labelEn}
              </span>
              {isActive && (
                <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-content">
                  <Check className="h-2.5 w-2.5" />
                </span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4 border-t theme-border pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="theme-text-subtle text-[11px]">
          {bn
            ? "DaisyUI v5 ও Tailwind CSS v4 — মোট ৩৬টি থিম (৩৫টি DaisyUI + ১টি Studio Teal) (লাইভ প্রিভিউ সহ)"
            : "Powered by DaisyUI v5 & Tailwind CSS v4 — all 36 themes (35 DaisyUI + 1 Studio Teal)"}
        </p>
      </div>

      <div className="space-y-2">
        <p className="theme-text-muted flex items-center gap-1.5 text-xs font-semibold">
          <Sun className="h-3.5 w-3.5 text-warning" />
          {bn
            ? `ডে / লাইট থিম (${DAY_THEME_PRESETS.length}টি)`
            : `Day / Light Themes (${DAY_THEME_PRESETS.length})`}
        </p>
        {renderGrid(DAY_THEME_PRESETS, dayPreset)}
      </div>

      <div className="space-y-2">
        <p className="theme-text-muted flex items-center gap-1.5 text-xs font-semibold">
          <Moon className="h-3.5 w-3.5 text-primary" />
          {bn
            ? `নাইট / ডার্ক থিম (${NIGHT_THEME_PRESETS.length}টি)`
            : `Night / Dark Themes (${NIGHT_THEME_PRESETS.length})`}
        </p>
        {renderGrid(NIGHT_THEME_PRESETS, nightPreset)}
      </div>
    </div>
  );
};
