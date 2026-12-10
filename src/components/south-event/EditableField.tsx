import { useEffect, useRef } from "react";

/**
 * 平常只顯示目前的值（或「尚未選擇」），按「選擇／編輯」才展開選單。
 * 展開時把這個欄位捲到 dialog 最上面，讓選單有最大的可見範圍。
 * 還沒填好的欄位用虛線框、灰底和紅色「選擇」按鈕標出來；填好的有綠色勾勾。
 */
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
  /** 必填內容是否完整（時間只選了開始就還不算） */
  complete: boolean;
  open: boolean;
  onToggle: () => void;
  error?: React.ReactNode;
  /** 選填欄位沒填時不用虛線和紅色按鈕催人去填 */
  optional?: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    // 等上一個欄位收起、這個展開後的版面算好再捲
    const id = requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      ref.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
    return () => cancelAnimationFrame(id);
  }, [open]);

  const empty = !summary;
  const relaxed = optional && empty;
  const frame = open
    ? "border-2 border-[#c92a2a] bg-white shadow-[0_4px_16px_rgba(201,42,42,0.10)]"
    : error
      ? "border-2 border-dashed border-[#e03131] bg-[#fff5f5]"
      : complete || relaxed
        ? "border border-[#dee2e6] bg-white"
        : "border border-dashed border-[#adb5bd] bg-[#f8f9fa]";

  return (
    // scroll-mt 留出 dialog 固定標題列的高度
    <section ref={ref} className={`scroll-mt-28 rounded-xl transition-colors ${frame}`}>
      <div className="flex min-h-14 items-center gap-3 px-4 py-2">
        <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center">
          {complete ? (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2b8a3e]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </span>
          ) : (
            <span className={`h-5 w-5 rounded-full border-2 ${relaxed ? "border-[#dee2e6]" : `border-dashed ${error ? "border-[#e03131]" : "border-[#adb5bd]"}`}`} />
          )}
        </span>
        <div className="w-[72px] shrink-0 text-[15px] font-medium">
          {label} {optional ? <span className="text-xs font-normal text-[#868e96]">選填</span> : <span className="text-[#c92a2a]">*</span>}
        </div>
        <div className={`min-w-0 flex-1 text-[15px] ${empty ? "text-[#868e96]" : complete ? "font-bold text-[#212529]" : "font-medium text-[#495057]"}`}>
          {empty ? (optional ? "未指定" : "尚未選擇") : summary}
          <span className="sr-only">{complete ? "（已填）" : optional ? "（選填，未指定）" : "（未完成）"}</span>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          className={`h-10 shrink-0 rounded-lg px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#c92a2a]/40 focus-visible:ring-offset-1 ${open
            ? "bg-[#f1f3f5] text-[#495057] hover:bg-[#e9ecef]"
            : complete || relaxed
              ? "border border-[#ced4da] bg-white text-[#495057] hover:bg-[#f8f9fa]"
              : "bg-[#c92a2a] text-white hover:bg-[#a61e1e]"}`}
        >
          {open ? "收起" : complete ? "編輯" : empty ? "選擇" : "繼續選"}
        </button>
      </div>
      {error && !open && <div className="px-4 pb-3 pl-[52px] text-sm text-[#c92a2a]">{error}</div>}
      {open && <div className="field-open flex flex-col gap-3 border-t border-[#f1f3f5] p-4">{children}</div>}
    </section>
  );
}
