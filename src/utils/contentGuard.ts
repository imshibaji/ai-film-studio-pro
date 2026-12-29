import { Language } from "../types/studio";

export interface OverwriteConfirmOptions {
  language: Language;
  bnLabel: string;
  enLabel: string;
  bnHint?: string;
  enHint?: string;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
}

export function hasMeaningfulText(value?: string | null): boolean {
  return Boolean(value && value.trim().length > 0);
}

/**
 * Tauri v2 (macOS WKWebView / Windows WebView2 / Linux WebKitGTK) and Browser-safe
 * Content Safety confirmation dialog that automatically matches Day (light) / Night (dark) mode.
 */
export function confirmOverwrite(
  hasExisting: boolean,
  options: OverwriteConfirmOptions
): Promise<boolean> {
  if (!hasExisting) return Promise.resolve(true);
  if (typeof document === "undefined") {
    return Promise.resolve(true);
  }

  const {
    language,
    bnLabel,
    enLabel,
    bnHint,
    enHint,
    confirmText,
    cancelText,
    danger = false,
  } = options;

  const isBn = language === "bn";
  const isLight =
    document.documentElement.classList.contains("light") ||
    document.body.classList.contains("light");

  const title = isBn ? "কন্টেন্ট সেফটি কনফার্মেশন" : "Content Safety Confirmation";
  const bodyMain = isBn
    ? `এখানে আগে থেকেই "${bnLabel}" আছে।`
    : `Existing content found: "${enLabel}".`;
  const bodyHint = isBn
    ? bnHint || "Cancel চাপলে আগের সব কন্টেন্ট সম্পূর্ণ সুরক্ষিত থাকবে।"
    : enHint || "Click Cancel to keep your existing content untouched.";
  const okLabel =
    confirmText ||
    (danger
      ? isBn
        ? "হ্যাঁ, ডিলিট করুন"
        : "Yes, Delete"
      : isBn
      ? "হ্যাঁ, রিপ্লেস করুন"
      : "Yes, Replace");
  const noLabel = cancelText || (isBn ? "না, বাতিল" : "Cancel");

  const theme = isLight
    ? {
        overlayBg: "rgba(15,23,42,0.28)",
        cardBg: "#ffffff",
        cardBorder: "1px solid #cbd5e1",
        cardColor: "#0f172a",
        cardShadow: "0 20px 50px rgba(15,23,42,0.18)",
        titleColor: "#0f172a",
        bodyColor: "#1e293b",
        hintColor: "#64748b",
        badgeDangerBg: "#ffe4e6",
        badgeDangerColor: "#be123c",
        badgeWarnBg: "#fef3c7",
        badgeWarnColor: "#b45309",
        cancelBg: "#f1f5f9",
        cancelBorder: "1px solid #cbd5e1",
        cancelColor: "#1e293b",
        okDangerBg: "#e11d48",
        okDangerColor: "#ffffff",
        okTealBg: "#0d9488",
        okTealColor: "#ffffff",
      }
    : {
        overlayBg: "rgba(2,6,23,0.78)",
        cardBg: "#0f172a",
        cardBorder: "1px solid rgba(45,212,191,0.35)",
        cardColor: "#e2e8f0",
        cardShadow: "0 24px 60px rgba(0,0,0,0.65)",
        titleColor: "#f8fafc",
        bodyColor: "#e2e8f0",
        hintColor: "#94a3b8",
        badgeDangerBg: "rgba(244,63,94,0.18)",
        badgeDangerColor: "#fda4af",
        badgeWarnBg: "rgba(245,158,11,0.18)",
        badgeWarnColor: "#fcd34d",
        cancelBg: "#1e293b",
        cancelBorder: "1px solid #334155",
        cancelColor: "#e2e8f0",
        okDangerBg: "#e11d48",
        okDangerColor: "#ffffff",
        okTealBg: "#14b8a6",
        okTealColor: "#020617",
      };

  return new Promise<boolean>((resolve) => {
    let settled = false;

    const overlay = document.createElement("div");
    overlay.style.cssText = `position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;background:${theme.overlayBg};backdrop-filter:blur(4px);font-family:system-ui,-apple-system,sans-serif;`;

    const card = document.createElement("div");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.style.cssText = `width:100%;max-width:420px;border-radius:16px;border:${theme.cardBorder};background:${theme.cardBg};color:${theme.cardColor};padding:20px;box-shadow:${theme.cardShadow};`;

    const header = document.createElement("div");
    header.style.cssText = "display:flex;align-items:center;gap:8px;margin-bottom:10px;";

    const badge = document.createElement("span");
    badge.textContent = "!";
    badge.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:8px;background:${
      danger ? theme.badgeDangerBg : theme.badgeWarnBg
    };color:${danger ? theme.badgeDangerColor : theme.badgeWarnColor};font-weight:800;font-size:13px;`;

    const titleEl = document.createElement("h3");
    titleEl.textContent = title;
    titleEl.style.cssText = `margin:0;font-size:14.5px;font-weight:700;color:${theme.titleColor};`;
    header.appendChild(badge);
    header.appendChild(titleEl);

    const pMain = document.createElement("p");
    pMain.textContent = bodyMain;
    pMain.style.cssText = `margin:0 0 8px 0;font-size:13px;line-height:1.5;color:${theme.bodyColor};`;

    const pHint = document.createElement("p");
    pHint.textContent = bodyHint;
    pHint.style.cssText = `margin:0 0 18px 0;font-size:12px;line-height:1.45;color:${theme.hintColor};`;

    const btnRow = document.createElement("div");
    btnRow.style.cssText = "display:flex;justify-content:flex-end;gap:8px;";

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.textContent = noLabel;
    cancelBtn.style.cssText = `border:${theme.cancelBorder};background:${theme.cancelBg};color:${theme.cancelColor};border-radius:10px;padding:8px 14px;font-size:12px;font-weight:600;cursor:pointer;`;

    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.textContent = okLabel;
    okBtn.style.cssText = `border:none;background:${
      danger ? theme.okDangerBg : theme.okTealBg
    };color:${danger ? theme.okDangerColor : theme.okTealColor};border-radius:10px;padding:8px 14px;font-size:12px;font-weight:700;cursor:pointer;`;

    btnRow.appendChild(cancelBtn);
    btnRow.appendChild(okBtn);

    card.appendChild(header);
    card.appendChild(pMain);
    card.appendChild(pHint);
    card.appendChild(btnRow);
    overlay.appendChild(card);

    const cleanup = (result: boolean) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("keydown", onKeyDown, true);
      overlay.remove();
      resolve(result);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        cleanup(false);
      } else if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        cleanup(true);
      }
    };

    cancelBtn.addEventListener("click", () => cleanup(false));
    okBtn.addEventListener("click", () => cleanup(true));
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) cleanup(false);
    });

    window.addEventListener("keydown", onKeyDown, true);
    document.body.appendChild(overlay);
    okBtn.focus();
  });
}
