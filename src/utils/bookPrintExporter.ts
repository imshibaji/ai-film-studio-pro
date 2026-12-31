import { CartoonScene, ComicPanel } from "../types/studio";

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatParagraphs(text: string): string {
  return String(text || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("\n");
}

export interface BuildBookHtmlOptions {
  mode: "storybook" | "comic";
  bookTitle: string;
  langLabel: string;
  storyBookFormat?: "pdf" | "audio";
  cartoonScenes: CartoonScene[];
  comicPanels: ComicPanel[];
  pageImages: Record<string, string>;
  panelImages: Record<string, string>;
}

/**
 * Generates a clean, self-contained, Unicode/Bengali-safe print-ready HTML book
 * suitable for Save-as-PDF in both Tauri WKWebView and desktop browsers.
 */
export function buildPrintableBookHtml(opts: BuildBookHtmlOptions): string {
  const {
    mode,
    bookTitle,
    langLabel,
    storyBookFormat = "pdf",
    cartoonScenes,
    comicPanels,
    pageImages,
    panelImages,
  } = opts;

  const isAudioBook = mode === "storybook" && storyBookFormat === "audio";

  const pagesHtml =
    mode === "storybook"
      ? cartoonScenes
          .map((page, idx) => {
            const img = !isAudioBook && page.imagePlacement !== "none" ? pageImages[page.id] : "";
            const imgTag = img
              ? `<figure class="art"><img src="${escapeHtml(img)}" alt="${escapeHtml(page.title)}" /></figure>`
              : "";
            const chapterBadge = page.chapterTitle
              ? `CH ${page.chapterNumber || 1}: ${escapeHtml(page.chapterTitle)}`
              : `PAGE ${idx + 1}`;
            const placement = page.imagePlacement || "start";
            return `
<section class="book-page">
  <div class="meta-row"><span>${chapterBadge}${page.shotLabel ? ` · ${escapeHtml(page.shotLabel)}` : ""}</span><span>${idx + 1} / ${cartoonScenes.length}</span></div>
  <h2>${escapeHtml(page.title || `Page ${idx + 1}`)}</h2>
  ${placement === "start" ? imgTag : ""}
  <div class="prose">${formatParagraphs(page.dialogue)}</div>
  ${placement === "middle" || placement === "end" ? imgTag : ""}
</section>`;
          })
          .join("\n")
      : comicPanels
          .map((panel, idx) => {
            const img = panelImages[panel.id];
            const bubblesHtml = (panel.bubbles || [])
              .map(
                (b) => `
      <div class="bubble ${escapeHtml(b.style || "speech")}" style="left:${b.x}%;top:${b.y}%;">
        ${escapeHtml(b.text)}
      </div>`
              )
              .join("\n");
            return `
<section class="book-page comic-page">
  <div class="meta-row"><span>PANEL ${panel.panelNumber || idx + 1}${panel.chapterTitle ? ` · ${escapeHtml(panel.chapterTitle)}` : ""}</span><span>${idx + 1} / ${comicPanels.length}</span></div>
  <h2>${escapeHtml(panel.title || `Panel ${idx + 1}`)}</h2>
  <div class="comic-frame">
    ${img ? `<img src="${escapeHtml(img)}" alt="${escapeHtml(panel.title)}" />` : `<div class="empty-art">Artwork Placeholder</div>`}
    ${bubblesHtml}
  </div>
</section>`;
          })
          .join("\n");

  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(bookTitle)} — ${mode === "storybook" ? "Story Book" : "Comic Book"}</title>
<style>
  @page { size: A4; margin: 16mm; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: #eef2f6;
    color: #0f172a;
    font-family: "Noto Sans Bengali", "Hind Siliguri", "Kohinoor Bangla", "Bangla Sangam MN", system-ui, -apple-system, sans-serif;
    line-height: 1.75;
  }
  .toolbar {
    position: sticky; top: 0; z-index: 10;
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 10px 20px; background: #0f172a; color: #f8fafc;
    font-size: 13px;
  }
  .toolbar button {
    border: 0; border-radius: 8px; padding: 8px 14px;
    background: #0d9488; color: #fff; font-weight: 700; cursor: pointer;
  }
  .cover {
    max-width: 210mm; min-height: 180mm; margin: 16px auto; padding: 48px 36px;
    background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px;
    display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center;
    page-break-after: always;
  }
  .cover .kicker { font-size: 11px; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; color: #0f766e; }
  .cover h1 { margin: 14px 0 8px; font-size: 32px; color: #0f172a; }
  .cover p { margin: 0; font-size: 13px; color: #475569; }
  .book-page {
    max-width: 210mm; margin: 16px auto; padding: 28px 32px;
    background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px;
    page-break-after: always;
  }
  .meta-row {
    display: flex; justify-content: space-between; font-size: 11px;
    font-weight: 700; letter-spacing: 0.05em; color: #64748b;
    border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin-bottom: 14px;
  }
  h2 { margin: 0 0 14px; font-size: 21px; color: #0f172a; line-height: 1.35; }
  .prose p { margin: 0 0 12px; font-size: 14.5px; color: #1e293b; text-align: justify; }
  .art { margin: 14px 0; text-align: center; }
  .art img { max-width: 100%; max-height: 120mm; border-radius: 8px; border: 1px solid #e2e8f0; }
  .comic-frame {
    position: relative; width: 100%; min-height: 120mm; border: 2px solid #0f172a;
    border-radius: 8px; overflow: hidden; background: #f8fafc;
    display: flex; align-items: center; justify-content: center;
  }
  .comic-frame img { width: 100%; height: auto; display: block; }
  .empty-art { padding: 60px 20px; color: #94a3b8; font-weight: 600; }
  .bubble {
    position: absolute; transform: translate(-50%, -50%);
    max-width: 46%; padding: 8px 12px; font-size: 12px; line-height: 1.4;
    background: #ffffff; color: #0f172a; border: 2px solid #0f172a; border-radius: 14px;
    box-shadow: 0 2px 6px rgba(0,0,0,0.18);
  }
  .bubble.caption { border-radius: 4px; background: #fef9c3; }
  .bubble.thought { border-style: dashed; }
  @media print {
    body { background: #ffffff; }
    .toolbar { display: none !important; }
    .cover, .book-page { margin: 0; border: 0; border-radius: 0; max-width: none; padding: 0; }
  }
</style>
</head>
<body>
  <div class="toolbar">
    <span><strong>${escapeHtml(bookTitle)}</strong> · ${mode === "storybook" ? (isAudioBook ? "Audio Story Script" : "Story Book") : "Comic Book"} · ${escapeHtml(langLabel)}</span>
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>
  <section class="cover">
    <div class="kicker">${mode === "storybook" ? (isAudioBook ? "Audio Story Edition" : "Illustrated Story Book") : "Comic Book Edition"}</div>
    <h1>${escapeHtml(bookTitle)}</h1>
    <p>${escapeHtml(langLabel)} · ${mode === "storybook" ? cartoonScenes.length : comicPanels.length} Pages · AI Film Studio Pro</p>
  </section>
  ${pagesHtml}
</body>
</html>`;
}
