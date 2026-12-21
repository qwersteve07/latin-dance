import { ActionIcon, Button, ButtonProps, ElementProps, Modal } from "@mantine/core";
import { Trash, X } from "lucide-react";
import { useMediaQuery } from "@mantine/hooks";
import { FormEvent, ReactNode, useState } from "react";

/**
 * 全站共用的視窗外框（樣式同新增舞會 EventDialog）：置中 Modal、固定的標題列與底部按鈕列。
 * 有 onSubmit 時內容包在 form 裡（編輯視窗）；沒有就是一般內容（詳情、確認視窗）。
 */
export default function DialogFrame({ opened, onClose, title, headerAction, onSubmit, footer, footerDivider = true, size = 760, zIndex, fullScreenOnMobile = true, children }: {
  opened: boolean;
  onClose: () => void;
  title: ReactNode;
  /** 標題列右上角、關閉鈕左邊的圖示按鈕（ActionIcon size="xl"） */
  headerAction?: ReactNode;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
  /** 底部列的內容（通常是 FooterStatus + 按鈕）；沒給就不顯示底部列 */
  footer?: ReactNode;
  /** 底部列上方是否有分隔線 */
  footerDivider?: boolean;
  size?: number;
  /** 疊在其他視窗上時要比較高（例如刪除確認） */
  zIndex?: number;
  /** 手機上是否全螢幕；確認框這種小視窗設 false */
  fullScreenOnMobile?: boolean;
  children: ReactNode;
}) {
  const isMobile = useMediaQuery("(max-width: 640px)");
  const fullScreen = Boolean(isMobile && fullScreenOnMobile);
  const sections = (
    <>
      <div className={`sticky top-0 z-30 flex items-center gap-4 rounded-t-[20px] border-b border-[var(--se-muted)] bg-[var(--se-surface)] px-8 py-6 max-sm:pl-5 ${headerAction ? "pr-32 max-sm:pr-[120px]" : "pr-20 max-sm:pr-16"} ${fullScreen ? "max-sm:rounded-none" : ""}`}>
        <h2 className="m-0 text-2xl font-bold">{title}</h2>
      </div>
      <div className="flex flex-col gap-7 px-8 py-6 max-sm:px-5">{children}</div>
      {footer && (
        <div className={`sticky bottom-0 z-30 flex items-center justify-between gap-4 rounded-b-[20px] bg-[var(--se-surface)] px-8 py-4 max-sm:flex-wrap max-sm:px-5 ${footerDivider ? "border-t border-[var(--se-muted-2)]" : ""}`}>
          {footer}
        </div>
      )}
    </>
  );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      fullScreen={fullScreen}
      zIndex={zIndex}
      size={size}
      radius={20}
      padding={0}
      withCloseButton={false}
      classNames={{ content: "event-dialog" }}
      overlayProps={{ backgroundOpacity: 0.55 }}
    >
      <div className="relative text-[var(--se-text)]">
        <div className="sticky top-0 z-40 h-0">
          <DialogCloseButton onClose={onClose} />
          {headerAction && <div className="absolute right-[76px] top-6 max-sm:right-[68px] max-sm:top-4">{headerAction}</div>}
        </div>
        {onSubmit ? (
          <form onSubmit={onSubmit} className="flex flex-col">{sections}</form>
        ) : (
          <div className="flex flex-col">{sections}</div>
        )}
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

/** 詳情裡的一列：圖示、標籤、內容；沒有內容就不顯示 */
export function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="grid grid-cols-[20px_64px_minmax(0,1fr)] items-start gap-x-3">
      <span className="flex h-6 items-center text-[var(--se-text-3)]" aria-hidden>{icon}</span>
      <span className="text-sm leading-6 text-[var(--se-text-3)]">{label}</span>
      <span className="text-[15px] leading-6 text-[var(--se-text)]">{children}</span>
    </div>
  );
}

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

/** Mantine Button（variant="default"）套用 dialog 的 --se-* 配色，dark mode 才會跟著 OS 切換 */
export const outlineButtonVars = (color = "var(--se-text)") => () => ({
  root: {
    "--button-bg": "var(--se-surface)",
    "--button-hover": "var(--se-subtle)",
    "--button-color": color,
    "--button-hover-color": color,
    "--button-bd": "1px solid var(--se-line)",
  },
});

/** Mantine ActionIcon 套用 --se-* 配色；沒給 border 就是無框（subtle） */
export const actionIconVars = ({ color = "var(--se-text-2)", hoverColor = color, bg = "transparent", hover = "var(--se-subtle)", border = "1px solid transparent" }: {
  color?: string;
  hoverColor?: string;
  bg?: string;
  hover?: string;
  border?: string;
} = {}) => () => ({
  root: { "--ai-bg": bg, "--ai-hover": hover, "--ai-color": color, "--ai-hover-color": hoverColor, "--ai-bd": border },
});

/** 編輯視窗右上角的關閉鈕（EventDialog 也用） */
export function DialogCloseButton({ onClose }: { onClose: () => void }) {
  // 定位放外層 div：ActionIcon 自帶 position: relative，會跟 Tailwind 的 absolute 搶
  return (
    <div className="absolute right-6 top-6 max-sm:right-4 max-sm:top-4">
      <ActionIcon
        aria-label="關閉"
        size="xl"
        variant="default"
        vars={actionIconVars({ bg: "var(--se-surface)", border: "1px solid var(--se-line)" })}
        onClick={onClose}
      >
        <X className="h-[18px] w-[18px]" aria-hidden="true" />
      </ActionIcon>
    </div>
  );
}

/** 全站共用的「取消」鈕：白底灰框、md，配色跟著 --se-* 走 */
export function CancelButton({ children = "取消", ...props }: ButtonProps & ElementProps<"button", keyof ButtonProps>) {
  return (
    <Button type="button" size="md" variant="default" vars={outlineButtonVars()} {...props}>
      {children}
    </Button>
  );
}

/** 刪除整筆資料（活動、帳號、場地…）：紅字外框；confirming 時變實心紅（兩段式確認用） */
export function DeleteButton({ children = "刪除", confirming = false, ...props }: ButtonProps & ElementProps<"button", keyof ButtonProps> & { confirming?: boolean }) {
  return (
    <Button
      type="button"
      size="md"
      {...(confirming ? { color: "var(--se-accent)" } : { variant: "default", vars: outlineButtonVars("var(--se-accent)") })}
      {...props}
    >
      {children}
    </Button>
  );
}

/** 刪除列表裡的單一項目（連結、課程…）：灰色垃圾桶，hover 變紅；高度同 Mantine 預設輸入框 */
export function RemoveItemButton({ onClick, label = "刪除" }: { onClick: () => void; label?: string }) {
  return (
    <ActionIcon
      aria-label={label}
      title={label}
      size="input-sm"
      variant="subtle"
      vars={actionIconVars({ color: "var(--se-text-3)", hoverColor: "var(--se-accent)", hover: "var(--se-muted)" })}
      onClick={onClick}
    >
      <Trash className="h-4 w-4" aria-hidden="true" />
    </ActionIcon>
  );
}

/** 展開欄位裡的「完成」鈕（收合欄位用） */
export function DoneButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button type="button" size="sm" color="var(--se-accent)" className="self-end" onClick={onClick} disabled={disabled}>
      完成
    </Button>
  );
}

/** 底部按鈕列：左邊（編輯時）刪除 + 狀態，右邊取消、送出 */
export function FooterActions({ onClose, onDelete, saving, missing, submitLabel, deleteHint, status }: {
  onClose: () => void;
  /** 有傳才顯示刪除；要按兩次（第二次是「確定刪除？」） */
  onDelete?: () => Promise<void> | void;
  saving: boolean;
  missing: number;
  submitLabel: string;
  /** 按下第一次刪除後顯示的提醒 */
  deleteHint?: string;
  /** 左側的狀態文字（通常是 FooterStatus），放在刪除鈕右邊 */
  status?: ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3">
      {confirming && deleteHint && <span className="basis-full text-[13px] text-[var(--se-text-3)]">{deleteHint}</span>}
      <div className="flex min-w-0 items-center gap-4">
        {onDelete && (
          <DeleteButton
            className="shrink-0"
            confirming={confirming}
            disabled={saving}
            onClick={() => (confirming ? onDelete() : setConfirming(true))}
            onBlur={() => setConfirming(false)}
          >
            {confirming ? "確定刪除？" : "刪除"}
          </DeleteButton>
        )}
        {status}
      </div>
      <div className="ml-auto flex shrink-0 gap-3">
        <CancelButton onClick={onClose} />
        <Button type="submit" size="md" loading={saving} color={missing ? "var(--se-accent-disabled)" : "var(--se-accent)"}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
