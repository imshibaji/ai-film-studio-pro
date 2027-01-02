/**
 * Official DaisyUI v5 Theme Registry (v1.2.120)
 *
 * Includes ALL 36 themes (35 DaisyUI v5 + 1 Studio Teal) DaisyUI v5 themes (19 Light/Day + 16 Dark/Night).
 * Enabled in `src/index.css` via `@plugin "daisyui" { themes: all; }`.
 */

export type ThemePolarity = "dark" | "light";
export type ThemePresetId = string;

export interface ThemePresetMeta {
  id: ThemePresetId;
  labelEn: string;
  base: ThemePolarity;
}

export const DAY_THEME_STORAGE_KEY = "afas_day_theme_preset_v1";
export const NIGHT_THEME_STORAGE_KEY = "afas_night_theme_preset_v1";

export const THEME_PRESETS: ThemePresetMeta[] = [
  // 19 DaisyUI v5 Light / Day Themes
  { id: "light", labelEn: "Light", base: "light" },
  { id: "cupcake", labelEn: "Cupcake", base: "light" },
  { id: "bumblebee", labelEn: "Bumblebee", base: "light" },
  { id: "emerald", labelEn: "Emerald", base: "light" },
  { id: "corporate", labelEn: "Corporate", base: "light" },
  { id: "retro", labelEn: "Retro", base: "light" },
  { id: "cyberpunk", labelEn: "Cyberpunk", base: "light" },
  { id: "valentine", labelEn: "Valentine", base: "light" },
  { id: "garden", labelEn: "Garden", base: "light" },
  { id: "lofi", labelEn: "Lo-Fi", base: "light" },
  { id: "pastel", labelEn: "Pastel", base: "light" },
  { id: "fantasy", labelEn: "Fantasy", base: "light" },
  { id: "wireframe", labelEn: "Wireframe", base: "light" },
  { id: "cmyk", labelEn: "CMYK", base: "light" },
  { id: "autumn", labelEn: "Autumn", base: "light" },
  { id: "acid", labelEn: "Acid", base: "light" },
  { id: "lemonade", labelEn: "Lemonade", base: "light" },
  { id: "winter", labelEn: "Winter", base: "light" },
  { id: "nord", labelEn: "Nord", base: "light" },
  { id: "caramellatte", labelEn: "Caramel Latte", base: "light" },
  { id: "silk", labelEn: "Silk", base: "light" },

  // 14 DaisyUI v5 Dark / Night Themes
  { id: "dark", labelEn: "Dark", base: "dark" },
  { id: "synthwave", labelEn: "Synthwave", base: "dark" },
  { id: "halloween", labelEn: "Halloween", base: "dark" },
  { id: "forest", labelEn: "Forest", base: "dark" },
  { id: "aqua", labelEn: "Aqua", base: "dark" },
  { id: "black", labelEn: "Black", base: "dark" },
  { id: "luxury", labelEn: "Luxury", base: "dark" },
  { id: "dracula", labelEn: "Dracula", base: "dark" },
  { id: "business", labelEn: "Business", base: "dark" },
  { id: "night", labelEn: "Night", base: "dark" },
  { id: "coffee", labelEn: "Coffee", base: "dark" },
  { id: "dim", labelEn: "Dim", base: "dark" },
  { id: "sunset", labelEn: "Sunset", base: "dark" },
  { id: "abyss", labelEn: "Abyss", base: "dark" },
  { id: "studio-teal", labelEn: "Studio Teal (Custom)", base: "dark" },
];

export const NIGHT_THEME_PRESETS = THEME_PRESETS.filter((t) => t.base === "dark");
export const DAY_THEME_PRESETS = THEME_PRESETS.filter((t) => t.base === "light");

export function resolveThemePreset(id: string): ThemePresetMeta {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

export function getSavedDayThemePreset(): ThemePresetId {
  try {
    const val = localStorage.getItem(DAY_THEME_STORAGE_KEY);
    if (val && DAY_THEME_PRESETS.some((t) => t.id === val)) return val;
  } catch {
    // ignore storage errors
  }
  return "winter";
}

export function getSavedNightThemePreset(): ThemePresetId {
  try {
    const val = localStorage.getItem(NIGHT_THEME_STORAGE_KEY);
    if (val && NIGHT_THEME_PRESETS.some((t) => t.id === val)) return val;
  } catch {
    // ignore storage errors
  }
  return "night";
}

export function saveThemePresetForPolarity(polarity: ThemePolarity, id: ThemePresetId): void {
  try {
    const key = polarity === "light" ? DAY_THEME_STORAGE_KEY : NIGHT_THEME_STORAGE_KEY;
    localStorage.setItem(key, id);
  } catch {
    // ignore storage errors
  }
}

export function applyThemePreset(root: HTMLElement, resolvedId: ThemePresetId): ThemePresetMeta {
  const preset = resolveThemePreset(resolvedId);
  root.classList.remove("dark", "light");
  root.classList.add(preset.base);
  root.setAttribute("data-theme", preset.id);
  root.setAttribute("data-theme-polarity", preset.base);
  return preset;
}

export function applyThemeForPolarity(root: HTMLElement, polarity: ThemePolarity): ThemePresetMeta {
  const presetId = polarity === "light" ? getSavedDayThemePreset() : getSavedNightThemePreset();
  return applyThemePreset(root, presetId);
}
