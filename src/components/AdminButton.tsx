import { Button } from "@mantine/core";
import { Pencil, Plus } from "lucide-react";
import { MouseEvent, ReactNode } from "react";

/** 後台用的小按鈕（新增 / 編輯），只在有權限時由呼叫端顯示 */
export default function AdminButton({ kind = "edit", onClick, children, className }: {
    kind?: "edit" | "add";
    onClick: (e: MouseEvent) => void;
    children?: ReactNode;
    className?: string;
}) {
    const Icon = kind === "add" ? Plus : Pencil;
    return (
        <Button size="compact-xs" variant={kind === "add" ? "filled" : "light"} className={`shrink-0 ${className ?? ""}`}
            onClick={(e: MouseEvent) => {
                e.stopPropagation();
                onClick(e);
            }}
            leftSection={<Icon className="h-3 w-3" />}>
            {children ?? (kind === "add" ? "新增" : "編輯")}
        </Button>
    );
}
