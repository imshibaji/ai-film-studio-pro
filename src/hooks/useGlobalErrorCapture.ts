import { useEffect } from "react";

type LogFn = (
  level: "info" | "success" | "warn" | "error",
  source: string,
  message: string
) => void;

function formatArg(arg: unknown): string {
  if (arg instanceof Error) {
    const stack = arg.stack ? `\n${arg.stack.split("\n").slice(0, 5).join("\n")}` : "";
    return `${arg.name}: ${arg.message}${stack}`;
  }
  if (typeof arg === "string") return arg;
  try {
    return JSON.stringify(arg);
  } catch {
    return String(arg);
  }
}

export function useGlobalErrorCapture(addDebugLog: LogFn): void {
  useEffect(() => {
    const onError = (event: ErrorEvent) => {
      const loc = event.filename
        ? ` @ ${event.filename.split(/[\\/]/).pop()}:${event.lineno}:${event.colno}`
        : "";
      const stack =
        event.error instanceof Error && event.error.stack
          ? `\n${event.error.stack.split("\n").slice(0, 6).join("\n")}`
          : "";
      addDebugLog("error", "Runtime", `${event.message || "Uncaught error"}${loc}${stack}`);
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      addDebugLog("error", "Promise", `Unhandled Rejection: ${formatArg(event.reason)}`);
    };

    const origError = console.error.bind(console);
    const origWarn = console.warn.bind(console);

    console.error = (...args: unknown[]) => {
      origError(...args);
      const text = args.map(formatArg).join(" ").trim();
      if (text) addDebugLog("error", "Console", text.slice(0, 1200));
    };

    console.warn = (...args: unknown[]) => {
      origWarn(...args);
      const text = args.map(formatArg).join(" ").trim();
      if (text) addDebugLog("warn", "Warning", text.slice(0, 900));
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onUnhandledRejection);

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onUnhandledRejection);
      console.error = origError;
      console.warn = origWarn;
    };
  }, [addDebugLog]);
}
