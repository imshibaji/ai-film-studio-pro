import React, { useEffect, useRef, useState } from "react";

type BufferedInputProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
> & {
  value: string;
  onCommit: (next: string) => void;
  delayMs?: number;
};

type BufferedTextareaProps = Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "onChange"
> & {
  value: string;
  onCommit: (next: string) => void;
  delayMs?: number;
};

function useBufferedValue(value: string, onCommit: (next: string) => void, delayMs = 260) {
  const [draft, setDraft] = useState(value);
  const focusedRef = useRef(false);
  const dirtyRef = useRef(false);
  const pendingValueRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;

  const flush = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (dirtyRef.current && pendingValueRef.current !== null) {
      const next = pendingValueRef.current;
      dirtyRef.current = false;
      pendingValueRef.current = null;
      commitRef.current(next);
    }
  };

  useEffect(() => {
    if (dirtyRef.current && value === pendingValueRef.current) {
      dirtyRef.current = false;
      pendingValueRef.current = null;
      return;
    }
    if (!focusedRef.current && !dirtyRef.current && value !== draft) {
      setDraft(value);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    return () => {
      flush();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChangeValue = (next: string) => {
    setDraft(next);
    dirtyRef.current = true;
    pendingValueRef.current = next;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      flush();
    }, delayMs);
  };

  return {
    draft,
    focusedRef,
    flush,
    handleChangeValue,
  };
}

export const BufferedInput: React.FC<BufferedInputProps> = ({
  value,
  onCommit,
  delayMs = 260,
  onFocus,
  onBlur,
  onKeyDown,
  ...rest
}) => {
  const { draft, focusedRef, flush, handleChangeValue } = useBufferedValue(
    value,
    onCommit,
    delayMs
  );

  return (
    <input
      {...rest}
      value={draft}
      onChange={(e) => handleChangeValue(e.target.value)}
      onFocus={(e) => {
        focusedRef.current = true;
        onFocus?.(e);
      }}
      onBlur={(e) => {
        focusedRef.current = false;
        flush();
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          flush();
        }
        onKeyDown?.(e);
      }}
    />
  );
};

export const BufferedTextarea: React.FC<BufferedTextareaProps> = ({
  value,
  onCommit,
  delayMs = 280,
  onFocus,
  onBlur,
  ...rest
}) => {
  const { draft, focusedRef, flush, handleChangeValue } = useBufferedValue(
    value,
    onCommit,
    delayMs
  );

  return (
    <textarea
      {...rest}
      value={draft}
      onChange={(e) => handleChangeValue(e.target.value)}
      onFocus={(e) => {
        focusedRef.current = true;
        onFocus?.(e);
      }}
      onBlur={(e) => {
        focusedRef.current = false;
        flush();
        onBlur?.(e);
      }}
    />
  );
};
