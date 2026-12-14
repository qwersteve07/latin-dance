import { CloseButton, TextInput } from "@mantine/core";
import { Search } from "lucide-react";

/** 權限管理各分頁的搜尋框：尺寸與圓角同對話框的輸入框（md、10px），左邊放大鏡，有字時右邊可清除 */
export default function SearchInput({ value, onChange, placeholder, className = "" }: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    className?: string;
}) {
    return (
        <TextInput
            className={`mb-6 max-w-sm ${className}`}
            size="md"
            radius={10}
            aria-label={placeholder}
            placeholder={placeholder}
            value={value}
            onChange={e => onChange(e.currentTarget.value)}
            leftSection={<Search className="h-[18px] w-[18px] text-[var(--se-text-3)]" aria-hidden />}
            rightSection={value ? <CloseButton aria-label="清除搜尋" onClick={() => onChange("")} /> : null}
        />
    );
}
