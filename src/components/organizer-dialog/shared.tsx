import { Button, FileButton, Group, Select, TextInput } from "@mantine/core";
import { ImagePlus, Plus } from "lucide-react";
import { Link, LinkType } from "@/types/organizer";
import { LinkIcon } from "@/components/OrganizerDetail";
import ThumbNail from "@/components/thumbnail";
import { Hint, RemoveItemButton, outlineButtonVars } from "@/components/dialog/DialogFrame";

/** 下拉選單的 portal 在視窗外，要加 event-dialog-pop 才會套到 dialog 的配色 */
export const selectPop = { zIndex: 1000, classNames: { dropdown: "event-dialog-pop" } };

const LINK_TYPES: { value: LinkType; label: string }[] = [
    { value: "instagram", label: "Instagram" },
    { value: "facebook", label: "Facebook" },
    { value: "youtube", label: "YouTube" },
    { value: "website", label: "網站" },
    { value: "location", label: "地圖" },
];

/** 列表下方的「＋ 新增…」鈕 */
export function AddItemButton({ children, onClick }: { children: string; onClick: () => void }) {
    return (
        <Button type="button" size="sm" variant="default" vars={outlineButtonVars()} className="self-start"
            leftSection={<Plus className="h-4 w-4" aria-hidden />} onClick={onClick}>
            {children}
        </Button>
    );
}

/** 頭像：點一下選圖片，存檔時才上傳 */
export function ThumbnailPicker({ url, name, onSelect }: { url: string; name: string; onSelect: (file: File) => void }) {
    return (
        <FileButton accept="image/png,image/jpeg" onChange={file => file && onSelect(file)}>
            {props => (
                <button {...props} type="button" aria-label="更換圖片"
                    className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-[14px] border border-[var(--se-line-strong)] bg-[var(--se-muted)] text-[var(--se-text-3)]">
                    {url || name ? <ThumbNail url={url} name={name} /> : <ImagePlus className="m-auto h-6 w-6" aria-hidden />}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                        <ImagePlus className="h-6 w-6" aria-hidden />
                    </span>
                </button>
            )}
        </FileButton>
    );
}

/** 連結列表：每列選類型、填網址；errorAt 回傳該列網址的錯誤 */
export function LinksEditor({ links, onChange, errorAt }: {
    links: Link[];
    onChange: (links: Link[]) => void;
    errorAt: (index: number) => string | undefined;
}) {
    const update = (index: number, patch: Partial<Link>) => onChange(links.map((l, i) => (i === index ? { ...l, ...patch } : l)));
    return (
        <div className="flex flex-col gap-3">
            {links.length === 0 && <Hint>還沒有連結</Hint>}
            {links.map((link, index) => (
                <div key={index} className="flex items-start gap-2">
                    <Select
                        aria-label="連結類型"
                        className="w-40 shrink-0 max-sm:w-[132px]"
                        size="md"
                        radius={10}
                        allowDeselect={false}
                        data={LINK_TYPES}
                        value={link.type}
                        onChange={value => value && update(index, { type: value as LinkType })}
                        leftSection={<LinkIcon type={link.type} className="text-[var(--se-text-3)]" />}
                        renderOption={({ option }) => (
                            <Group gap="xs"><LinkIcon type={option.value as LinkType} />{option.label}</Group>
                        )}
                        comboboxProps={selectPop}
                    />
                    <TextInput
                        aria-label="網址"
                        className="min-w-0 flex-1"
                        size="md"
                        radius={10}
                        placeholder="https://"
                        value={link.url}
                        onChange={e => update(index, { url: e.currentTarget.value })}
                        error={errorAt(index)}
                    />
                    <div className="flex h-[42px] items-center">
                        <RemoveItemButton onClick={() => onChange(links.filter((_, i) => i !== index))} />
                    </div>
                </div>
            ))}
            <AddItemButton onClick={() => onChange([...links, { type: "instagram", url: "" }])}>新增連結</AddItemButton>
        </div>
    );
}

export async function uploadImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("fileName", file.name);

    const privateKey = "private_vxrsHaS+udt8+fpp8iAdnAPYATI=";
    const auth = btoa(privateKey + ":");
    const res = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
        method: "POST",
        headers: { Authorization: `Basic ${auth}` },
        body: formData,
    }).then(r => r.json());
    if (!res?.url) throw new Error("圖片上傳失敗");
    return res.url;
}
