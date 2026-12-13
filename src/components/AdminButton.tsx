import { Button, ButtonProps } from "@mantine/core";
import { Pencil, Plus } from "lucide-react";
import { MouseEvent, ReactNode } from "react";

/** 後台用的按鈕（新增 / 編輯），只在有權限時由呼叫端顯示；新增是 xs（30px），編輯放在標題、列表旁所以維持小尺寸 */
export default function AdminButton({ kind = "edit", size, onClick, children, className }: {
    kind?: "edit" | "add";
    /** 覆寫預設尺寸，例如編輯跟新增並排時讓編輯也用 xs，兩顆一樣大 */
    size?: ButtonProps["size"];
    onClick: (e: MouseEvent) => void;
    children?: ReactNode;
    className?: string;
}) {
    const isAdd = kind === "add";
    const Icon = isAdd ? Plus : Pencil;
    const finalSize = size ?? (isAdd ? "xs" : "compact-xs");
    const small = String(finalSize).startsWith("compact");
    return (
        <Button size={finalSize} variant={isAdd ? "filled" : "light"} className={`shrink-0 ${className ?? ""}`}
            onClick={(e: MouseEvent) => {
                e.stopPropagation();
                onClick(e);
            }}
            leftSection={<Icon className={small ? "h-3 w-3" : "h-4 w-4"} />}>
            {children ?? (isAdd ? "新增" : "編輯")}
        </Button>
    );
}
