import { useEffect, useRef } from "react";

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
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onToggle(); }}
          aria-expanded={open}
          className={`h-10 shrink-0 rounded-lg px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--se-ring)] focus-visible:ring-offset-1 ${open
            ? "bg-[var(--se-muted)] text-[var(--se-text-2)] hover:bg-[var(--se-muted-2)]"
            : complete || relaxed
              ? "border border-[var(--se-line-strong)] bg-[var(--se-surface)] text-[var(--se-text-2)] hover:bg-[var(--se-subtle)]"
              : "bg-[var(--se-accent)] text-white hover:bg-[var(--se-accent-strong)]"}`}
        >
          {open ? "收起" : complete ? "編輯" : empty ? "選擇" : "繼續選"}
        </button>
      </div>
      {error && !open && <div className="px-4 pb-3 pl-[52px] text-sm text-[var(--se-accent)]">{error}</div>}
      {open && <div className="field-open flex flex-col gap-3 border-t border-[var(--se-muted)] p-4">{children}</div>}
    </section>
  );
}
