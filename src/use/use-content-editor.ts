import { useState } from "react";
import { useUser } from "@/use/use-user";

/** 管理 ContentEditDialog（與 Workshop / 場地視窗）的開關狀態；canEdit 只有 superUser / user 為 true */
export function useContentEditor<T extends Record<string, any>>() {
    const { isLogin, isSU, userRole } = useUser();
    const [opened, setOpened] = useState(false);
    const [item, setItem] = useState<T | null>(null);
    const [defaults, setDefaults] = useState<Partial<T> | undefined>(undefined);

    return {
        canEdit: isLogin && isSU(userRole),
        drawerProps: { opened, item, defaults, onClose: () => setOpened(false) },
        openCreate: (presets?: Partial<T>) => {
            setItem(null);
            setDefaults(presets);
            setOpened(true);
        },
        openEdit: (target: T) => {
            setItem(target);
            setDefaults(undefined);
            setOpened(true);
        },
    };
}
