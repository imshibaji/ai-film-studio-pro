/**
 * Lightweight, safe Markdown-to-HTML renderer for inline preview inside Project workspace.
 * Supports headings, bold, italic, inline code, fenced code blocks, lists, blockquotes,
 * horizontal rules, simple GFM tables, and http(s) links.
 */
function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderInline(text: string): string {
  let out = escapeHtml(text);
  // Inline code
  out = out.replace(/`([^`]+)`/g, '<code style="background:rgba(255,255,255,0.08);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:0.9em;color:#5eead4;">$1</code>');
  // Bold + italic
  out = out.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  // Bold
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#f3f4f6;">$1</strong>');
  // Italic
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  // Links (only http/https)
  out = out.replace(
    /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" style="color:#2dd4bf;text-decoration:underline;">$1</a>'
  );
  return out;
}

export function renderMarkdownToHtml(md: string): string {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let inCode = false;
  let codeLines: string[] = [];
  let inUl = false;
  let inOl = false;
  let inTable = false;

  const closeLists = () => {
    if (inUl) {
      html.push("</ul>");
      inUl = false;
    }
    if (inOl) {
      html.push("</ol>");
      inOl = false;
    }
  };

  const closeTable = () => {
    if (inTable) {
      html.push("</tbody></table></div>");
      inTable = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Fenced code blocks
    if (line.trim().startsWith("```")) {
      closeLists();
      closeTable();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        html.push(
          `<pre style="background:#0f172a;border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:12px;overflow-x:auto;margin:10px 0;font-family:monospace;font-size:12px;color:#e2e8f0;"><code>${escapeHtml(
            codeLines.join("\n")
          )}</code></pre>`
        );
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      closeLists();
      closeTable();
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      closeLists();
      closeTable();
      html.push('<hr style="border:none;border-top:1px solid rgba(255,255,255,0.12);margin:14px 0;" />');
      continue;
    }

    // Headings
    const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      closeLists();
      closeTable();
      const level = hMatch[1].length;
      const sizes = ["1.5em", "1.25em", "1.08em", "0.98em"];
      const color = level <= 2 ? "#5eead4" : "#f3f4f6";
      html.push(
        `<h${level} style="font-size:${sizes[level - 1]};font-weight:700;color:${color};margin:14px 0 6px;line-height:1.3;">${renderInline(
          hMatch[2]
        )}</h${level}>`
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      closeLists();
      closeTable();
      html.push(
        `<blockquote style="border-left:3px solid #14b8a6;padding:4px 12px;margin:8px 0;color:#cbd5e1;background:rgba(20,184,166,0.06);border-radius:0 6px 6px 0;">${renderInline(
          trimmed.replace(/^>\s?/, "")
        )}</blockquote>`
      );
      continue;
    }

    // Simple GFM table
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      closeLists();
      const cells = trimmed
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
      if (cells.every((c) => /^:?-{2,}:?$/.test(c))) {
        continue;
      }
      if (!inTable) {
        inTable = true;
        html.push(
          '<div style="overflow-x:auto;margin:10px 0;"><table style="width:100%;border-collapse:collapse;font-size:12px;"><thead><tr>' +
            cells
              .map(
                (c) =>
                  `<th style="border:1px solid rgba(255,255,255,0.12);padding:6px 10px;text-align:left;background:rgba(255,255,255,0.06);color:#5eead4;">${renderInline(
                    c
                  )}</th>`
              )
              .join("") +
            "</tr></thead><tbody>"
        );
      } else {
        html.push(
          "<tr>" +
            cells
              .map(
                (c) =>
                  `<td style="border:1px solid rgba(255,255,255,0.08);padding:6px 10px;color:#e5e7eb;">${renderInline(
                    c
                  )}</td>`
              )
              .join("") +
            "</tr>"
        );
      }
      continue;
    } else {
      closeTable();
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      if (inOl) {
        html.push("</ol>");
        inOl = false;
      }
      if (!inUl) {
        html.push('<ul style="list-style:disc;padding-left:20px;margin:6px 0;color:#e5e7eb;">');
        inUl = true;
      }
      html.push(`<li style="margin:3px 0;line-height:1.5;">${renderInline(trimmed.replace(/^[-*+]\s+/, ""))}</li>`);
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      if (inUl) {
        html.push("</ul>");
        inUl = false;
      }
      if (!inOl) {
        html.push('<ol style="list-style:decimal;padding-left:20px;margin:6px 0;color:#e5e7eb;">');
        inOl = true;
      }
      html.push(`<li style="margin:3px 0;line-height:1.5;">${renderInline(trimmed.replace(/^\d+\.\s+/, ""))}</li>`);
      continue;
    }

    closeLists();
    html.push(`<p style="margin:6px 0;line-height:1.6;color:#d4d4d8;">${renderInline(trimmed)}</p>`);
  }

  closeLists();
  closeTable();
  if (inCode) {
    html.push(
      `<pre style="background:#0f172a;border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:12px;overflow-x:auto;margin:10px 0;font-family:monospace;font-size:12px;color:#e2e8f0;"><code>${escapeHtml(
        codeLines.join("\n")
      )}</code></pre>`
    );
  }
  return html.join("\n");
}
