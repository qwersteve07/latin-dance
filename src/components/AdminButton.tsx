import { Button } from "@mantine/core";
import { Pencil, Plus } from "lucide-react";
import { MouseEvent, ReactNode } from "react";

/** 後台用的按鈕（新增 / 編輯），只在有權限時由呼叫端顯示；新增跟其他主要按鈕一樣是 md，編輯放在標題、列表旁所以維持小尺寸 */
export default function AdminButton({ kind = "edit", onClick, children, className }: {
    kind?: "edit" | "add";
    onClick: (e: MouseEvent) => void;
    children?: ReactNode;
    className?: string;
}) {
    const isAdd = kind === "add";
    const Icon = isAdd ? Plus : Pencil;
    return (
        <Button size={isAdd ? "md" : "compact-xs"} variant={isAdd ? "filled" : "light"} className={`shrink-0 ${className ?? ""}`}
            onClick={(e: MouseEvent) => {
                e.stopPropagation();
                onClick(e);
            }}
            leftSection={<Icon className={isAdd ? "h-4 w-4" : "h-3 w-3"} />}>
            {children ?? (isAdd ? "新增" : "編輯")}
        </Button>
    );
}
