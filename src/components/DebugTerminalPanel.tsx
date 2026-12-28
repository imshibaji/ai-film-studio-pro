import React, { useEffect, useRef, useState, useCallback } from "react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import "@xterm/xterm/css/xterm.css";
import {
  Terminal,
  Bug,
  X,
  Plus,
  ExternalLink,
  Trash2,
  Copy,
  Check,
  FolderOpen,
  Maximize2,
  Minimize2,
  RotateCw,
} from "lucide-react";
import { Language } from "../types/studio";
import {
  isTauriRuntime,
  listenPtyExit,
  listenPtyOutput,
  openProjectFolder,
  openSystemTerminal,
  ptyKill,
  ptyResize,
  ptySpawn,
  ptyWrite,
} from "../utils/tauri";

export interface DebugLogEntry {
  id: string;
  time: string;
  level: "info" | "success" | "warn" | "error";
  source: string;
  message: string;
}

interface TerminalSessionMeta {
  id: string;
  title: string;
  shell: string;
  cwd: string;
  status: "starting" | "running" | "exited" | "preview";
}

interface DebugTerminalPanelProps {
  isOpen: boolean;
  onClose: () => void;
  language: Language;
  activeProjectPath: string | null;
  logs: DebugLogEntry[];
  onClearLogs: () => void;
  onAddLog: (level: DebugLogEntry["level"], source: string, message: string) => void;
}

const TERMINAL_THEME = {
  background: "#0b1118",
  foreground: "#e2e8f0",
  cursor: "#14b8a6",
  cursorAccent: "#0b1118",
  selectionBackground: "rgba(20, 184, 166, 0.30)",
  black: "#0f172a",
  red: "#f87171",
  green: "#34d399",
  yellow: "#fbbf24",
  blue: "#60a5fa",
  magenta: "#c084fc",
  cyan: "#22d3ee",
  white: "#e2e8f0",
  brightBlack: "#64748b",
  brightRed: "#fca5a5",
  brightGreen: "#6ee7b7",
  brightYellow: "#fcd34d",
  brightBlue: "#93c5fd",
  brightMagenta: "#d8b4fe",
  brightCyan: "#67e8f9",
  brightWhite: "#f8fafc",
};

interface PtyTerminalPaneProps {
  session: TerminalSessionMeta;
  visible: boolean;
  nativeMode: boolean;
  onMetaUpdate: (id: string, patch: Partial<TerminalSessionMeta>) => void;
  onRegisterHandle: (id: string, handle: { clear: () => void; copyAll: () => string; focus: () => void; fit: () => void } | null) => void;
  onAddLog: (level: DebugLogEntry["level"], source: string, message: string) => void;
}

const PtyTerminalPane: React.FC<PtyTerminalPaneProps> = ({
  session,
  visible,
  nativeMode,
  onMetaUpdate,
  onRegisterHandle,
  onAddLog,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<XTerm | null>(null);
  const fitRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const term = new XTerm({
      fontFamily:
        "'JetBrains Mono', 'Fira Code', Menlo, Monaco, 'Cascadia Code', Consolas, monospace",
      fontSize: 12.5,
      lineHeight: 1.35,
      cursorBlink: true,
      cursorStyle: "bar",
      scrollback: 5000,
      theme: TERMINAL_THEME,
      allowProposedApi: true,
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();
    term.loadAddon(fitAddon);
    term.loadAddon(webLinksAddon);
    term.open(el);
    termRef.current = term;
    fitRef.current = fitAddon;

    const doFit = () => {
      try {
        fitAddon.fit();
        if (nativeMode && term.cols > 0 && term.rows > 0) {
          ptyResize(session.id, term.cols, term.rows).catch(() => {});
        }
      } catch {
        // Ignore transient resize errors while hidden
      }
    };

    onRegisterHandle(session.id, {
      clear: () => term.clear(),
      copyAll: () => {
        const buffer = term.buffer.active;
        const lines: string[] = [];
        for (let i = 0; i < buffer.length; i += 1) {
          const line = buffer.getLine(i);
          if (line) lines.push(line.translateToString(true));
        }
        return lines.join("\n").trimEnd();
      },
      focus: () => term.focus(),
      fit: doFit,
    });

    let unlistenOut: (() => void) | null = null;
    let unlistenExit: (() => void) | null = null;
    let dataDisposable: { dispose: () => void } | null = null;
    let disposed = false;

    if (!nativeMode) {
      term.writeln("\x1b[1;36mAI Film Studio Pro — Integrated Terminal\x1b[0m");
      term.writeln("\x1b[33mBrowser Preview Mode detected.\x1b[0m");
      term.writeln(
        "Run \x1b[1;32mnpm install && npm run tauri:dev\x1b[0m inside your desktop shell to attach a live native OS PTY terminal (zsh / bash / PowerShell)."
      );
      term.write("\r\n\x1b[90mpreview $ \x1b[0m");
      onMetaUpdate(session.id, { status: "preview", shell: "preview" });
    } else {
      const startSession = async () => {
        unlistenOut = await listenPtyOutput((payload) => {
          if (!disposed && payload.session_id === session.id) {
            term.write(payload.data);
          }
        });
        unlistenExit = await listenPtyExit((payload) => {
          if (!disposed && payload.session_id === session.id) {
            onMetaUpdate(session.id, { status: "exited" });
            term.writeln("\r\n\x1b[90m[Process completed — click Restart or + to open a new shell]\x1b[0m");
          }
        });

        // Fit once before spawning so shell starts at the exact viewport size.
        doFit();
        try {
          const info = await ptySpawn(
            session.id,
            Math.max(term.cols, 40),
            Math.max(term.rows, 12),
            session.cwd || undefined
          );
          if (disposed) {
            ptyKill(session.id).catch(() => {});
            return;
          }
          const shellBase = info.shell.split(/[\\/]/).pop() || info.shell;
          onMetaUpdate(session.id, {
            shell: shellBase,
            title: shellBase,
            cwd: info.cwd,
            status: "running",
          });
          onAddLog("success", "Terminal", `Started real PTY session: ${shellBase} @ ${info.cwd}`);
          term.focus();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          term.writeln(`\x1b[31mFailed to start PTY shell: ${msg}\x1b[0m`);
          onMetaUpdate(session.id, { status: "exited" });
          onAddLog("error", "Terminal", msg);
        }

        dataDisposable = term.onData((chunk) => {
          if (!disposed) {
            ptyWrite(session.id, chunk).catch(() => {});
          }
        });
      };

      startSession();
    }

    const ro = new ResizeObserver(() => {
      if (containerRef.current && containerRef.current.offsetParent !== null) {
        requestAnimationFrame(doFit);
      }
    });
    ro.observe(el);

    return () => {
      disposed = true;
      ro.disconnect();
      dataDisposable?.dispose();
      unlistenOut?.();
      unlistenExit?.();
      onRegisterHandle(session.id, null);
      if (nativeMode) {
        ptyKill(session.id).catch(() => {});
      }
      term.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id, nativeMode]);

  useEffect(() => {
    if (visible && fitRef.current && termRef.current) {
      const id = requestAnimationFrame(() => {
        try {
          fitRef.current?.fit();
          if (nativeMode && termRef.current && termRef.current.cols > 0 && termRef.current.rows > 0) {
            ptyResize(session.id, termRef.current.cols, termRef.current.rows).catch(() => {});
          }
          termRef.current?.focus();
        } catch {
          // ignore
        }
      });
      return () => cancelAnimationFrame(id);
    }
  }, [visible, nativeMode, session.id]);

  return (
    <div
      ref={containerRef}
      className={`vscode-terminal-shell keep-dark-surface h-full w-full ${
        visible ? "block" : "hidden"
      }`}
    />
  );
};

export const DebugTerminalPanel: React.FC<DebugTerminalPanelProps> = ({
  isOpen,
  onClose,
  language,
  activeProjectPath,
  logs,
  onClearLogs,
  onAddLog,
}) => {
  const nativeMode = isTauriRuntime();
  const [tab, setTab] = useState<"terminal" | "debug">("terminal");
  const [panelHeight, setPanelHeight] = useState<number>(280);
  const [isMaximized, setIsMaximized] = useState<boolean>(false);
  const [copied, setCopied] = useState(false);

  const [sessions, setSessions] = useState<TerminalSessionMeta[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const handlesRef = useRef<
    Record<string, { clear: () => void; copyAll: () => string; focus: () => void; fit: () => void }>
  >({});
  const seqRef = useRef<number>(1);
  const dragStartRef = useRef<{ y: number; h: number } | null>(null);

  const createSession = useCallback(
    (cwdOverride?: string) => {
      const num = seqRef.current++;
      const id = `term-${Date.now()}-${num}`;
      const meta: TerminalSessionMeta = {
        id,
        title: nativeMode ? `shell ${num}` : "preview",
        shell: nativeMode ? "pty" : "preview",
        cwd: cwdOverride ?? activeProjectPath ?? "",
        status: nativeMode ? "starting" : "preview",
      };
      setSessions((prev) => [...prev, meta]);
      setActiveSessionId(id);
      setTab("terminal");
    },
    [activeProjectPath, nativeMode]
  );

  // Auto-open the first real terminal session the first time the panel is opened.
  useEffect(() => {
    if (isOpen && sessions.length === 0) {
      createSession();
    }
  }, [isOpen, sessions.length, createSession]);

  // Refit active terminal when panel height changes.
  useEffect(() => {
    if (!isOpen || tab !== "terminal" || !activeSessionId) return;
    const id = requestAnimationFrame(() => {
      handlesRef.current[activeSessionId]?.fit();
    });
    return () => cancelAnimationFrame(id);
  }, [panelHeight, isMaximized, isOpen, tab, activeSessionId]);

  const handleMetaUpdate = useCallback(
    (id: string, patch: Partial<TerminalSessionMeta>) => {
      setSessions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...patch } : s))
      );
    },
    []
  );

  const handleRegisterHandle = useCallback(
    (
      id: string,
      handle: { clear: () => void; copyAll: () => string; focus: () => void; fit: () => void } | null
    ) => {
      if (handle) {
        handlesRef.current[id] = handle;
      } else {
        delete handlesRef.current[id];
      }
    },
    []
  );

  const closeSession = (id: string) => {
    ptyKill(id).catch(() => {});
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (activeSessionId === id) {
        setActiveSessionId(remaining.length > 0 ? remaining[remaining.length - 1].id : null);
      }
      return remaining;
    });
  };

  const restartActiveSession = () => {
    if (!activeSessionId) {
      createSession();
      return;
    }
    const current = sessions.find((s) => s.id === activeSessionId);
    const cwd = current?.cwd || activeProjectPath || "";
    closeSession(activeSessionId);
    setTimeout(() => createSession(cwd), 30);
  };

  const startResizeDrag = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsMaximized(false);
    dragStartRef.current = { y: e.clientY, h: panelHeight };
    const onMove = (ev: MouseEvent) => {
      if (!dragStartRef.current) return;
      const delta = dragStartRef.current.y - ev.clientY;
      const maxH = Math.round(window.innerHeight * 0.82);
      setPanelHeight(Math.max(180, Math.min(maxH, dragStartRef.current.h + delta)));
    };
    const onUp = () => {
      dragStartRef.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleOpenSystemTerminal = async () => {
    try {
      const msg = await openSystemTerminal(activeProjectPath || undefined);
      onAddLog("success", "Terminal", msg);
    } catch (err) {
      onAddLog("error", "Terminal", err instanceof Error ? err.message : String(err));
    }
  };

  const handleOpenProjectFolder = async () => {
    if (!activeProjectPath) {
      onAddLog("warn", "Project", "No hard-disk project folder active yet.");
      return;
    }
    try {
      const msg = await openProjectFolder(activeProjectPath);
      onAddLog("success", "Project", msg);
    } catch (err) {
      onAddLog("error", "Project", err instanceof Error ? err.message : String(err));
    }
  };

  const copyAll = () => {
    const text =
      tab === "terminal" && activeSessionId
        ? handlesRef.current[activeSessionId]?.copyAll() || ""
        : logs
            .map((l) => `[${l.time}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}`)
            .join("\n");
    navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const clearCurrent = () => {
    if (tab === "terminal" && activeSessionId) {
      handlesRef.current[activeSessionId]?.clear();
      handlesRef.current[activeSessionId]?.focus();
    } else {
      onClearLogs();
    }
  };

  if (!isOpen) return null;

  const activeSession = sessions.find((s) => s.id === activeSessionId);
  const bodyHeight = isMaximized ? Math.round(window.innerHeight * 0.72) : panelHeight;

  return (
    <div className="no-print vscode-terminal-panel keep-dark-surface fixed bottom-0 left-0 right-0 z-40 border-t border-slate-700 bg-[#0b1118] text-slate-100 shadow-2xl">
      {/* Drag-to-resize handle (VS Code style) */}
      <div
        onMouseDown={startResizeDrag}
        className="h-1.5 w-full cursor-ns-resize bg-transparent transition hover:bg-teal-500/60"
        title="Drag to resize terminal height"
      />

      {/* Panel Header */}
      <div className="term-header flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0f1722] px-3 py-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab("terminal")}
            data-active={tab === "terminal" ? "true" : "false"}
            className="term-tab inline-flex items-center gap-1.5 border-b-2 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition" 
          >
            <Terminal className="h-3.5 w-3.5" />
            Terminal
          </button>
          <button
            type="button"
            onClick={() => setTab("debug")}
            data-active={tab === "debug" ? "true" : "false"}
            className="term-tab inline-flex items-center gap-1.5 border-b-2 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition" 
          >
            <Bug className="h-3.5 w-3.5" />
            Debug Console ({logs.length})
          </button>
          <span className="term-cwd ml-2 hidden truncate font-mono text-[10px] md:inline">
            {activeSession?.cwd || activeProjectPath || "~"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => createSession()}
            className="term-btn term-btn-accent inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition"
            title="New Terminal"
          >
            <Plus className="h-3 w-3" />
            <span className="hidden sm:inline">
              {language === "bn" ? "নতুন" : "New"}
            </span>
          </button>
          {activeSession?.status === "exited" && (
            <button
              type="button"
              onClick={restartActiveSession}
              className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 hover:border-amber-400"
              title="Restart exited shell"
            >
              <RotateCw className="h-3 w-3" />
              Restart
            </button>
          )}
          {activeProjectPath && (
            <button
              type="button"
              onClick={handleOpenProjectFolder}
              className="term-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition"
              title="Open project folder in OS file manager"
            >
              <FolderOpen className="h-3 w-3 text-teal-400" />
              <span className="hidden lg:inline">
                {language === "bn" ? "ফোল্ডার" : "Folder"}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={handleOpenSystemTerminal}
            className="term-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition"
            title="Pop out native OS Terminal window"
          >
            <ExternalLink className="h-3 w-3" />
            <span className="hidden lg:inline">
              {language === "bn" ? "এক্সটার্নাল" : "OS Terminal"}
            </span>
          </button>
          <button
            type="button"
            onClick={copyAll}
            className="term-btn rounded-md border p-1 transition"
            title="Copy buffer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={clearCurrent}
            className="term-btn term-btn-danger rounded-md border p-1 transition"
            title="Clear"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsMaximized((m) => !m)}
            className="term-btn rounded-md border p-1 transition"
            title={isMaximized ? "Restore panel size" : "Maximize panel"}
          >
            {isMaximized ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="term-btn rounded-md border p-1 transition"
            title="Close panel"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex w-full overflow-hidden" style={{ height: `${bodyHeight}px` }}>
        {/* Terminal Sessions */}
        <div className={`relative flex-1 overflow-hidden ${tab === "terminal" ? "block" : "hidden"}`}>
          {sessions.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-slate-400">
              <Terminal className="h-8 w-8 text-slate-600" />
              <p className="text-xs">No active terminal sessions.</p>
              <button
                type="button"
                onClick={() => createSession()}
                className="inline-flex items-center gap-1.5 rounded-md bg-teal-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-teal-400"
              >
                <Plus className="h-3.5 w-3.5" />
                Open Terminal
              </button>
            </div>
          ) : (
            sessions.map((sess) => (
              <PtyTerminalPane
                key={sess.id}
                session={sess}
                visible={tab === "terminal" && sess.id === activeSessionId}
                nativeMode={nativeMode}
                onMetaUpdate={handleMetaUpdate}
                onRegisterHandle={handleRegisterHandle}
                onAddLog={onAddLog}
              />
            ))
          )}
        </div>

        {/* VS Code-style Right Terminal Session List */}
        {tab === "terminal" && sessions.length > 0 && (
          <div className="term-sidebar w-40 shrink-0 border-l p-1.5">
            <div className="mb-1 flex items-center justify-between px-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <span>Shells</span>
              <button
                type="button"
                onClick={() => createSession()}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-teal-300"
                title="New terminal"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
            <div className="space-y-0.5 overflow-y-auto">
              {sessions.map((sess) => {
                const active = sess.id === activeSessionId;
                const dotColor =
                  sess.status === "running"
                    ? "bg-emerald-400"
                    : sess.status === "starting"
                    ? "bg-teal-400 animate-pulse"
                    : sess.status === "preview"
                    ? "bg-amber-400"
                    : "bg-slate-500";
                return (
                  <div
                    key={sess.id}
                    onClick={() => setActiveSessionId(sess.id)}
                    data-active={active ? "true" : "false"}
                    className="term-shell-item group flex cursor-pointer items-center justify-between rounded-md px-2 py-1 text-[11px] transition" 
                  >
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />
                      <Terminal className="h-3 w-3 shrink-0" />
                      <span className="truncate font-mono">{sess.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        closeSession(sess.id);
                      }}
                      className="opacity-0 transition hover:text-rose-400 group-hover:opacity-100"
                      title="Kill terminal"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Debug Console */}
        {tab === "debug" && (
          <div className="h-full w-full space-y-1 overflow-y-auto bg-[#0b1118] p-2.5 font-mono text-[11px]">
            {logs.length === 0 ? (
              <p className="text-slate-500">No debug events recorded yet.</p>
            ) : (
              logs.map((entry) => {
                const color =
                  entry.level === "error"
                    ? "text-rose-400"
                    : entry.level === "warn"
                    ? "text-amber-300"
                    : entry.level === "success"
                    ? "text-emerald-300"
                    : "text-slate-300";
                return (
                  <div
                    key={entry.id}
                    className="flex gap-2 border-b border-slate-900 pb-1"
                  >
                    <span className="shrink-0 text-slate-500">{entry.time}</span>
                    <span className="shrink-0 text-teal-400">[{entry.source}]</span>
                    <span className={color}>{entry.message}</span>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
