/**
 * Zero-dependency, XSS-safe Markdown-to-HTML renderer for live Storyboard preview.
 * Escapes raw HTML first, then converts headings, fenced code blocks, blockquotes,
 * horizontal rules, tables, lists, inline code, bold, and italic into clean HTML.
 */

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInline(line: string): string {
  let out = escapeHtml(line);
  // Inline code first so contents aren't parsed as bold/italic
  out = out.replace(
    /`([^`]+)`/g,
    '<code class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-teal-300">$1</code>'
  );
  // Bold
  out = out.replace(
    /\*\*([^*]+)\*\*/g,
    '<strong class="font-semibold text-slate-100">$1</strong>'
  );
  // Italic
  out = out.replace(
    /(^|[^*])\*([^*]+)\*/g,
    '$1<em class="italic text-slate-300">$2</em>'
  );
  return out;
}

export function renderMarkdownToHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];

  let inCode = false;
  let codeLang = "";
  let codeLines: string[] = [];
  let inUl = false;
  let inOl = false;
  let tableRows: string[][] = [];

  const flushLists = () => {
    if (inUl) {
      html.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      html.push("</ol>");
      inOl = false;
    }
  };

  const flushTable = () => {
    if (tableRows.length === 0) return;
    const header = tableRows[0];
    const body = tableRows.slice(1);
    html.push(
      '<div class="my-3 overflow-x-auto rounded-xl border border-slate-800">'
    );
    html.push('<table class="w-full border-collapse text-left text-xs">');
    html.push('<thead class="bg-slate-900/90 text-teal-300"><tr>');
    header.forEach((cell) => {
      html.push(
        `<th class="border-b border-slate-800 px-3 py-2 font-semibold">${renderInline(
          cell.trim()
        )}</th>`
      );
    });
    html.push("</tr></thead><tbody>");
    body.forEach((row) => {
      html.push('<tr class="border-b border-slate-800/70 last:border-b-0">');
      row.forEach((cell) => {
        html.push(
          `<td class="px-3 py-2 align-top text-slate-300">${renderInline(
            cell.trim()
          )}</td>`
        );
      });
      html.push("</tr>");
    });
    html.push("</tbody></table></div>");
    tableRows = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    // Fenced code blocks
    if (trimmed.startsWith("```")) {
      if (!inCode) {
        flushLists();
        flushTable();
        inCode = true;
        codeLang = trimmed.slice(3).trim();
        codeLines = [];
      } else {
        const label = codeLang
          ? `<div class="border-b border-slate-800 bg-slate-900 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-slate-400">${escapeHtml(
              codeLang
            )}</div>`
          : "";
        html.push(
          `<div class="my-2 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">${label}<pre class="overflow-x-auto whitespace-pre-wrap p-3 font-mono text-[11.5px] leading-relaxed text-emerald-200">${escapeHtml(
            codeLines.join("\n")
          )}</pre></div>`
        );
        inCode = false;
        codeLang = "";
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(raw);
      continue;
    }

    // Markdown table rows
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      flushLists();
      const cells = trimmed.slice(1, -1).split("|");
      const isSeparator = cells.every((c) => /^[\s:-]+$/.test(c));
      if (!isSeparator) {
        tableRows.push(cells);
      }
      continue;
    } else if (tableRows.length > 0) {
      flushTable();
    }

    if (!trimmed) {
      flushLists();
      continue;
    }

    // Horizontal rule
    if (/^---+$/.test(trimmed)) {
      flushLists();
      html.push('<hr class="my-4 border-slate-800" />');
      continue;
    }

    // Headings
    if (trimmed.startsWith("### ")) {
      flushLists();
      html.push(
        `<h3 class="mt-5 mb-2 flex items-center gap-2 text-sm font-bold text-teal-300">${renderInline(
          trimmed.slice(4)
        )}</h3>`
      );
      continue;
    }
    if (trimmed.startsWith("## ")) {
      flushLists();
      html.push(
        `<h2 class="mt-6 mb-2.5 border-b border-slate-800 pb-1.5 text-base font-bold text-slate-100">${renderInline(
          trimmed.slice(3)
        )}</h2>`
      );
      continue;
    }
    if (trimmed.startsWith("# ")) {
      flushLists();
      html.push(
        `<h1 class="mb-3 text-lg font-extrabold tracking-tight text-white">${renderInline(
          trimmed.slice(2)
        )}</h1>`
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith("> ")) {
      flushLists();
      html.push(
        `<blockquote class="my-2 rounded-r-lg border-l-2 border-teal-500 bg-teal-500/10 px-3 py-2 text-xs text-slate-200">${renderInline(
          trimmed.slice(2)
        )}</blockquote>`
      );
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      if (inOl) {
        html.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        html.push(
          '<ul class="my-1.5 list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-300">'
        );
        inUl = true;
      }
      html.push(`<li>${renderInline(trimmed.replace(/^[-*]\s+/, ""))}</li>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) {
        html.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        html.push(
          '<ol class="my-1.5 list-decimal space-y-1 pl-5 text-xs leading-relaxed text-slate-300">'
        );
        inOl = true;
      }
      html.push(`<li>${renderInline(trimmed.replace(/^\d+\.\s+/, ""))}</li>`);
      continue;
    }

    // Regular paragraph
    flushLists();
    html.push(
      `<p class="my-1.5 text-xs leading-relaxed text-slate-300">${renderInline(
        trimmed
      )}</p>`
    );
  }

  flushLists();
  flushTable();
  if (inCode && codeLines.length > 0) {
    html.push(
      `<pre class="my-2 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11.5px] text-emerald-200">${escapeHtml(
        codeLines.join("\n")
      )}</pre>`
    );
  }

  return html.join("\n");
}
