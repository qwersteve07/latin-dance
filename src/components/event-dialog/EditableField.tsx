import { Button } from "@mantine/core";
import { useEffect, useRef } from "react";

/** 右側切換鈕的三種狀態：展開中（灰底）、已填（白底灰框）、待填（實心 accent） */
const toggleVars = {
  open: {
    "--button-bg": "var(--se-muted)",
    "--button-hover": "var(--se-muted-2)",
    "--button-color": "var(--se-text-2)",
    "--button-hover-color": "var(--se-text-2)",
    "--button-bd": "1px solid transparent",
  },
  done: {
    "--button-bg": "var(--se-surface)",
    "--button-hover": "var(--se-subtle)",
    "--button-color": "var(--se-text-2)",
    "--button-hover-color": "var(--se-text-2)",
    "--button-bd": "1px solid var(--se-line-strong)",
  },
  todo: {
    "--button-bg": "var(--se-accent)",
    "--button-hover": "var(--se-accent-strong)",
    "--button-color": "#fff",
    "--button-hover-color": "#fff",
    "--button-bd": "1px solid transparent",
  },
};

export default function EditableField({
  label,
  summary,
  complete,
  open,
  onToggle,
  error,
  optional = false,
  children,
}: {
  label: string;
  summary: React.ReactNode;
  complete: boolean;
  open: boolean;
  onToggle: () => void;
  error?: React.ReactNode;
  optional?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      ref.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  const empty = !summary;
  const relaxed = optional && empty;
  const frame = open
    ? "border-2 border-[var(--se-accent)] bg-[var(--se-surface)] shadow-[0_4px_16px_rgba(201,42,42,0.10)]"
    : error
      ? "border-2 border-dashed border-[var(--se-danger)] bg-[var(--se-accent-soft)]"
      : complete || relaxed
        ? "border border-[var(--se-line)] bg-[var(--se-surface)]"
        : "border border-dashed border-[var(--se-line-dashed)] bg-[var(--se-subtle)]";

  return (
    <section ref={ref} className={`scroll-mt-28 rounded-xl transition-colors ${frame}`}>
      {/* 整列都能點開；鍵盤操作走右邊的按鈕 */}
      <div onClick={onToggle} className="flex min-h-14 cursor-pointer select-none items-center gap-3 px-4 py-2">
        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center">
          {complete ? (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--se-success)]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
          ) : (
            <span className={`h-5 w-5 rounded-full border-2 ${relaxed ? "border-[var(--se-line)]" : `border-dashed ${error ? "border-[var(--se-danger)]" : "border-[var(--se-line-dashed)]"}`}`} />
          )}
        </span>
        <div className="w-[72px] shrink-0 text-[15px] font-medium">
          {label} {optional ? <span className="text-xs font-normal text-[var(--se-text-4)]">選填</span> : <span className="text-[var(--se-accent)]">*</span>}
        </div>
        <div className={`min-w-0 flex-1 text-[15px] ${empty ? "text-[var(--se-text-4)]" : complete ? "font-bold text-[var(--se-text)]" : "font-medium text-[var(--se-text-2)]"}`}>
          {empty ? (optional ? "未指定" : "尚未選擇") : summary}
          <span className="sr-only">{complete ? "（已填）" : optional ? "（選填，未指定）" : "（未完成）"}</span>
        </div>
        <Button
          type="button"
          size="sm"
          radius="md"
          fw={500}
          className="shrink-0"
          onClick={(e) => { e.stopPropagation(); onToggle(); }}
          aria-expanded={open}
          vars={() => ({ root: open ? toggleVars.open : complete || relaxed ? toggleVars.done : toggleVars.todo })}
        >
          {open ? "收起" : complete ? "編輯" : empty ? "選擇" : "繼續選"}
        </Button>
      </div>
      {error && !open && <div className="px-4 pb-3 pl-[52px] text-sm text-[var(--se-accent)]">{error}</div>}
      {open && <div className="field-open flex flex-col gap-3 border-t border-[var(--se-muted)] p-4">{children}</div>}
    </section>
  );
}
