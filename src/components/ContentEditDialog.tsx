import { useEffect, useState } from "react";
import { Checkbox, NumberInput, Select, Textarea, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useSWRConfig } from "swr";
import { fetcher } from "@/utils/fetcher";
import { ContentCollection } from "@/types/content";
import { ContentField, emptyContent } from "@/const/content-fields";
import { contentCityList } from "@/const/cities";
import { contentsKey } from "@/use/use-contents";
import { chipClass, segClass } from "@/components/event-dialog/styles";
import DialogFrame, { FooterActions, FooterStatus, Hint, Label, SectionTitle, hintBelow } from "@/components/dialog/DialogFrame";

type Props = {
    collection: ContentCollection;
    opened: boolean;
    onClose: () => void;
    /** 編輯的資料；新增時為 null */
    item: Record<string, any> | null;
    /** 新增時額外帶入的預設值（例如文章的分類） */
    defaults?: Record<string, any>;
    fields: ContentField[];
    title: string;
    /** 刪除前顯示的提醒 */
    deleteHint?: string;
};

// 選項不多時用一排按鈕（同新增舞會的舞種），太多才用下拉選單
const MAX_CHIP_OPTIONS = 6;

const get = (obj: Record<string, any>, path: string) =>
    path.split(".").reduce((acc, key) => (acc == null ? acc : acc[key]), obj as any);

const isEmpty = (value: unknown) => value === undefined || value === null || String(value).trim() === "";

/**
 * 依欄位設定（src/const/content-fields.ts）產生的新增 / 編輯視窗，樣式同新增舞會；
 * 用在新手導讀、舞會指引、其他資訊。存檔後直接更新 SWR 快取。
 */
export default function ContentEditDialog({ collection, opened, onClose, item, defaults, fields, title, deleteHint }: Props) {
    const { mutate } = useSWRConfig();
    const [saving, setSaving] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState("");
    const isNew = !item;
    // 欄位設定自己有 city（例如場地只能選實際城市）就不再加「地區」
    const hasOwnCity = fields.some(field => field.key === "city");
    const requiredPaths = fields
        .filter(field => "required" in field && field.required)
        .map(field => (field.type === "i18n" ? `${field.key}.tw` : field.key));

    const form = useForm<Record<string, any>>({
        mode: "controlled",
        initialValues: {},
        validate: values => {
            const errors: Record<string, string> = {};
            requiredPaths.forEach(path => {
                if (isEmpty(get(values, path))) errors[path] = "必填";
            });
            return errors;
        },
    });
    const values = form.getValues();

    useEffect(() => {
        if (!opened) return;
        setError("");
        setSubmitted(false);
        const base = emptyContent(collection);
        const source = item ?? { ...base, ...defaults };
        // 舊資料的 i18n 欄位可能是純字串，轉成 { tw, en }
        const next: Record<string, any> = { ...base, ...source };
        fields.forEach(field => {
            if (field.type !== "i18n") return;
            const raw = next[field.key];
            next[field.key] = typeof raw === "string" ? { tw: raw, en: "" } : { tw: raw?.tw ?? "", en: raw?.en ?? "" };
        });
        next.order = typeof next.order === "number" ? next.order : "";
        form.setValues(next);
        form.resetDirty(next);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, item, defaults]);

    const missing = requiredPaths.filter(path => isEmpty(get(values, path))).length;
    const err = (path: string) => (submitted ? (form.errors[path] as string | undefined) : undefined);

    async function request(url: string, options: RequestInit) {
        const result = await fetcher(url, options);
        if (!result || result.error) throw new Error(result?.error || "儲存失敗");
        await mutate(contentsKey(collection), { result: result.result }, { revalidate: false });
    }

    async function handleSubmit(v: Record<string, any>) {
        setSaving(true);
        setError("");
        const body = { ...v, order: v.order === "" || v.order === undefined ? null : Number(v.order) };
        try {
            if (isNew) {
                await request(contentsKey(collection), { method: "POST", body: JSON.stringify(body) });
            } else {
                await request(`${contentsKey(collection)}/${encodeURIComponent(item.id)}`, { method: "PUT", body: JSON.stringify(body) });
            }
            onClose();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setSaving(false);
        }
    }

    async function handleDelete() {
        if (!item) return;
        setSaving(true);
        try {
            await request(`${contentsKey(collection)}/${encodeURIComponent(item.id)}`, { method: "DELETE" });
            onClose();
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e));
        } finally {
            setSaving(false);
        }
    }

    const description = (field: ContentField) => ("description" in field ? field.description : undefined);
    const required = (field: ContentField) => ("required" in field ? Boolean(field.required) : false);

    const renderField = (field: ContentField) => {
        const desc = description(field);
        const req = required(field);
        switch (field.type) {
            case "i18n": {
                const Input = field.multiline ? Textarea : TextInput;
                const extra = field.multiline ? { autosize: true, minRows: 4 } : {};
                return (
                    // 多行文字上下排，單行左右並排
                    <div key={field.key} className={field.multiline ? "flex flex-col gap-4" : "grid grid-cols-2 gap-4 max-sm:grid-cols-1"}>
                        <Input label={<Label required={req}>{field.label}（中文）</Label>} description={desc} {...hintBelow} size="lg" radius={10} {...extra}
                            {...form.getInputProps(`${field.key}.tw`)} error={err(`${field.key}.tw`)} />
                        <Input label={<Label>{field.label}（English）</Label>} placeholder="沒填時英文版顯示中文" size="lg" radius={10} {...extra}
                            {...form.getInputProps(`${field.key}.en`)} />
                    </div>
                );
            }
            case "id":
                return (
                    <TextInput key={field.key} label={<Label>{field.label}</Label>} disabled={!isNew} placeholder="留空自動產生" size="lg" radius={10}
                        description={isNew ? desc ?? "留空會自動產生" : "建立後不能修改"} {...hintBelow}
                        {...form.getInputProps(field.key)} error={err(field.key)} />
                );
            case "select": {
                if (field.options.length <= MAX_CHIP_OPTIONS) {
                    const current = values[field.key];
                    return (
                        <div key={field.key} className="flex flex-col gap-2">
                            <Label required={req}>{field.label}</Label>
                            <div className="flex flex-wrap gap-2">
                                {field.options.map(o => (
                                    <button type="button" key={o.value} aria-pressed={current === o.value} className={chipClass(current === o.value)}
                                        onClick={() => form.setFieldValue(field.key, !req && current === o.value ? "" : o.value)}>
                                        {o.label}
                                    </button>
                                ))}
                            </div>
                            {desc && <Hint>{desc}</Hint>}
                            {err(field.key) && <span className="text-sm text-[var(--se-accent)]">請選擇{field.label}</span>}
                        </div>
                    );
                }
                return (
                    <Select key={field.key} label={<Label required={req}>{field.label}</Label>} description={desc} {...hintBelow} size="lg" radius={10}
                        data={field.options} searchable allowDeselect={!req} comboboxProps={{ zIndex: 1000 }}
                        {...form.getInputProps(field.key)} error={err(field.key)} />
                );
            }
            case "checkbox":
                return (
                    <label key={field.key} className="flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-[10px] border border-[var(--se-line)] px-3.5">
                        <Checkbox color="red" {...form.getInputProps(field.key, { type: "checkbox" })} />
                        <span className="font-medium">{field.label}</span>
                        {desc && <span className="text-[13px] text-[var(--se-text-3)]">{desc}</span>}
                    </label>
                );
            case "textarea":
                return <Textarea key={field.key} label={<Label required={req}>{field.label}</Label>} description={desc} {...hintBelow} size="lg" radius={10} autosize minRows={4}
                    {...form.getInputProps(field.key)} error={err(field.key)} />;
            default:
                return <TextInput key={field.key} type={field.type === "url" ? "url" : field.type === "date" ? "date" : field.type === "time" ? "time" : "text"}
                    label={<Label required={req}>{field.label}</Label>} description={desc} {...hintBelow} size="lg" radius={10}
                    placeholder={field.type === "url" ? "https://…" : undefined}
                    {...form.getInputProps(field.key)} error={err(field.key)} />;
        }
    };

    return (
        <DialogFrame
            opened={opened}
            onClose={onClose}
            size={fields.some(f => f.type === "i18n" && f.multiline) ? 760 : 680}
            title={`${isNew ? "新增" : "編輯"}${title}`}
            onSubmit={e => { setSubmitted(true); form.onSubmit(handleSubmit)(e); }}
            footer={<>
                <FooterStatus missing={missing} error={error} />
                <FooterActions onClose={onClose} onDelete={isNew ? undefined : handleDelete} saving={saving} missing={missing}
                    submitLabel={isNew ? `新增${title}` : "儲存"} deleteHint={deleteHint} />
            </>}
        >
            {fields.map(renderField)}

            <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
                <SectionTitle>顯示設定</SectionTitle>
                {!hasOwnCity && (
                    <div className="flex flex-col gap-2">
                        <Label>顯示在哪個地區</Label>
                        <div className="flex flex-wrap gap-1 self-start rounded-[10px] bg-[var(--se-muted)] p-1">
                            {contentCityList.map(c => (
                                <button type="button" key={c.id} aria-pressed={values.city === c.id} className={segClass(values.city === c.id)}
                                    onClick={() => form.setFieldValue("city", c.id)}>{c.name}</button>
                            ))}
                        </div>
                        <Hint>選「全部地區」會在每個地區都顯示</Hint>
                    </div>
                )}
                <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
                    <NumberInput label={<Label>排序</Label>} description="數字越小越前面；沒填的依建立順序排在後面" {...hintBelow}
                        allowDecimal={false} size="lg" radius={10} {...form.getInputProps("order")} />
                </div>
            </div>
        </DialogFrame>
    );
}
