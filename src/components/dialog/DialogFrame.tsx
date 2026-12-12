import { Modal } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { FormEvent, ReactNode, useState } from "react";

/**
 * 後台編輯視窗的共用外框（樣式同新增舞會 EventDialog）：置中 Modal、固定的標題列與底部按鈕列。
 * 用在 Workshop、場地等編輯視窗。
 */
export default function DialogFrame({ opened, onClose, title, onSubmit, footer, size = 760, children }: {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  /** 底部列的內容（通常是 FooterStatus + 按鈕） */
  footer: ReactNode;
  size?: number;
  children: ReactNode;
}) {
  const isMobile = useMediaQuery("(max-width: 640px)");
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      fullScreen={isMobile}
      size={size}
      radius={20}
      padding={0}
      withCloseButton={false}
      classNames={{ content: "event-dialog" }}
      overlayProps={{ backgroundOpacity: 0.55 }}
    >
      <div className="relative text-[var(--se-text)]">
        <div className="sticky top-0 z-40 h-0">
          <button type="button" aria-label="關閉" onClick={onClose} className="absolute right-6 top-6 max-sm:right-4 max-sm:top-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--se-line)] bg-[var(--se-surface)]">
            <svg className="text-[var(--se-text-2)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        <form onSubmit={onSubmit} className="flex flex-col">
          <div className="sticky top-0 z-30 flex items-center gap-4 rounded-t-[20px] border-b border-[var(--se-muted)] bg-[var(--se-surface)] px-8 py-6 pr-20 max-sm:rounded-none max-sm:px-5">
            <h2 className="m-0 text-2xl font-bold">{title}</h2>
          </div>
          <div className="flex flex-col gap-7 px-8 py-6 max-sm:px-5">{children}</div>
          <div className="sticky bottom-0 flex items-center justify-between gap-4 rounded-b-[20px] border-t border-[var(--se-muted-2)] bg-[var(--se-surface)] px-8 py-4 max-sm:flex-wrap max-sm:px-5">
            {footer}
          </div>
        </form>
      </div>
    </Modal>
  );
}

export function Label({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <span className="text-[15px] font-medium text-[var(--se-text)]">
      {children} {required && <span className="text-[var(--se-accent)]">*</span>}
    </span>
  );
}

/** 欄位下方的小字說明 */
export function Hint({ children }: { children: ReactNode }) {
  return <span className="text-[13px] text-[var(--se-text-3)]">{children}</span>;
}

/** 讓 Mantine 輸入框的 description 顯示在輸入框下方、用小字（與 Hint 一致） */
export const hintBelow = {
  inputWrapperOrder: ["label", "input", "description", "error"] as ("label" | "input" | "description" | "error")[],
  classNames: { description: "!mt-1.5 !text-[13px] !leading-normal !text-[var(--se-text-3)]" },
};

export function SectionTitle({ children }: { children: ReactNode }) {
  return <div className="text-[13px] font-bold tracking-wider text-[var(--se-text-3)]">{children}</div>;
}

/** 底部左側：必填狀態與錯誤訊息 */
export function FooterStatus({ missing, error }: { missing: number; error?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 text-sm font-medium">
      <span className={missing ? "text-[var(--se-text-3)]" : "text-[var(--se-success)]"}>{missing ? `必填還差 ${missing} 項` : "必填都填好了"}</span>
      {error && <span className="text-[var(--se-accent)]">{error}</span>}
    </div>
  );
}

const outlineBtn = "h-12 rounded-xl border border-[var(--se-line)] bg-[var(--se-surface)] px-5 text-base disabled:opacity-60";

/** 底部右側：（編輯時）刪除、取消、送出 */
export function FooterActions({ onClose, onDelete, saving, missing, submitLabel, deleteHint }: {
  onClose: () => void;
  /** 有傳才顯示刪除；要按兩次（第二次是「確定刪除？」） */
  onDelete?: () => Promise<void> | void;
  saving: boolean;
  missing: number;
  submitLabel: string;
  /** 按下第一次刪除後顯示的提醒 */
  deleteHint?: string;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex shrink-0 flex-col items-end gap-2">
      {confirming && deleteHint && <span className="max-w-md text-right text-[13px] text-[var(--se-text-3)]">{deleteHint}</span>}
      <div className="flex gap-3 max-sm:flex-wrap max-sm:justify-end">
        {onDelete && (
          <button
            type="button"
            disabled={saving}
            onClick={() => (confirming ? onDelete() : setConfirming(true))}
            onBlur={() => setConfirming(false)}
            className={confirming ? "h-12 rounded-xl bg-[var(--se-accent)] px-5 text-base text-white disabled:opacity-60" : `${outlineBtn} text-[var(--se-accent)]`}
          >
            {confirming ? "確定刪除？" : "刪除"}
          </button>
        )}
        <button type="button" onClick={onClose} className={outlineBtn}>取消</button>
        <button type="submit" disabled={saving} className={`h-12 rounded-xl px-7 text-base font-medium text-white ${missing ? "bg-[var(--se-accent-disabled)]" : "bg-[var(--se-accent)]"} disabled:opacity-60`}>
          {saving ? "儲存中…" : submitLabel}
        </button>
      </div>
    </div>
  );
}
