import { useEffect, useState } from "react";
import { Button, Checkbox, Drawer, Group, NumberInput, Select, Text, Textarea, TextInput } from "@mantine/core";
import { TimeInput } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useSWRConfig } from "swr";
import { fetcher } from "@/utils/fetcher";
import { ContentCollection } from "@/types/content";
import { ContentField, emptyContent } from "@/const/content-fields";
import { contentCityList } from "@/const/cities";
import { contentsKey } from "@/use/use-contents";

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

const get = (obj: Record<string, any>, path: string) =>
    path.split(".").reduce((acc, key) => (acc == null ? acc : acc[key]), obj as any);

/** 依欄位設定產生的新增 / 編輯表單，存檔後直接更新 SWR 快取 */
export default function ContentEditDrawer({ collection, opened, onClose, item, defaults, fields, title, deleteHint }: Props) {
    const { mutate } = useSWRConfig();
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [error, setError] = useState("");
    const isNew = !item;
    // 欄位設定自己有 city（例如場地只能選實際城市）就不再加「地區」
    const hasOwnCity = fields.some(field => field.key === "city");

    const form = useForm<Record<string, any>>({
        mode: "controlled",
        initialValues: {},
        validate: values => {
            const errors: Record<string, string> = {};
            fields.forEach(field => {
                if (!("required" in field) || !field.required) return;
                const path = field.type === "i18n" ? `${field.key}.tw` : field.key;
                const value = get(values, path);
                if (value === undefined || value === null || String(value).trim() === "") {
                    errors[path] = "必填";
                }
            });
            return errors;
        },
    });

    useEffect(() => {
        if (!opened) return;
        setError("");
        setConfirmDelete(false);
        const base = emptyContent(collection);
        const source = item ?? { ...base, ...defaults };
        // 舊資料的 i18n 欄位可能是純字串，轉成 { tw, en }
        const values: Record<string, any> = { ...base, ...source };
        fields.forEach(field => {
            if (field.type !== "i18n") return;
            const raw = values[field.key];
            values[field.key] = typeof raw === "string" ? { tw: raw, en: "" } : { tw: raw?.tw ?? "", en: raw?.en ?? "" };
        });
        form.setValues(values);
        form.resetDirty(values);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, item, defaults]);

    async function request(url: string, options: RequestInit) {
        const result = await fetcher(url, options);
        if (!result || result.error) throw new Error(result?.error || "儲存失敗");
        await mutate(contentsKey(collection), { result: result.result }, { revalidate: false });
    }

    async function handleSubmit(values: Record<string, any>) {
        setSaving(true);
        setError("");
        try {
            if (isNew) {
                await request(contentsKey(collection), { method: "POST", body: JSON.stringify(values) });
            } else {
                await request(`${contentsKey(collection)}/${encodeURIComponent(item.id)}`, { method: "PUT", body: JSON.stringify(values) });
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
        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }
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

    const renderField = (field: ContentField) => {
        const description = "description" in field ? field.description : undefined;
        const required = "required" in field ? field.required : false;

        switch (field.type) {
            case "i18n": {
                const Input = field.multiline ? Textarea : TextInput;
                const extra = field.multiline ? { autosize: true, minRows: 3 } : {};
                return (
                    <div key={field.key} className="flex flex-col gap-2">
                        <Input label={`${field.label}（中文）`} withAsterisk={required} description={description} {...extra} {...form.getInputProps(`${field.key}.tw`)} />
                        <Input label={`${field.label}（English）`} description="沒填時英文版會顯示中文" {...extra} {...form.getInputProps(`${field.key}.en`)} />
                    </div>
                );
            }
            case "id":
                return (
                    <TextInput key={field.key} label={field.label} disabled={!isNew}
                        description={isNew ? description ?? "留空會自動產生" : "建立後不能修改"}
                        {...form.getInputProps(field.key)} />
                );
            case "select":
                return (
                    <Select key={field.key} label={field.label} withAsterisk={required} description={description}
                        data={field.options} searchable allowDeselect={!required}
                        {...form.getInputProps(field.key)} />
                );
            case "checkbox":
                return (
                    <Checkbox key={field.key} label={field.label} description={description}
                        {...form.getInputProps(field.key, { type: "checkbox" })} />
                );
            case "textarea":
                return <Textarea key={field.key} label={field.label} withAsterisk={required} description={description} autosize minRows={3} {...form.getInputProps(field.key)} />;
            case "time":
                return <TimeInput key={field.key} label={field.label} withAsterisk={required} description={description} {...form.getInputProps(field.key)} />;
            case "date":
                return <TextInput key={field.key} type="date" label={field.label} withAsterisk={required} description={description} {...form.getInputProps(field.key)} />;
            default:
                return <TextInput key={field.key} type={field.type === "url" ? "url" : "text"} label={field.label} withAsterisk={required} description={description} {...form.getInputProps(field.key)} />;
        }
    };

    return (
        <Drawer position="right" size="lg" opened={opened} onClose={onClose}
            title={<span className="font-bold">{isNew ? "新增" : "編輯"}{title}</span>}>
            <form className="flex flex-col gap-4" onSubmit={form.onSubmit(handleSubmit)}>
                {fields.map(renderField)}
                {!hasOwnCity && <Select label="地區" description="選「全部地區」會在每個地區都顯示" data={contentCityList.map(c => ({ value: c.id, label: c.name }))}
                    allowDeselect={false} {...form.getInputProps("city")} />}
                <NumberInput label="排序" description="數字越小越前面；沒填的依建立順序排在後面" allowDecimal={false}
                    {...form.getInputProps("order")} value={form.values.order ?? ""} />
                {confirmDelete && deleteHint && <Text c="dimmed" size="sm">{deleteHint}</Text>}
                {error && <Text c="red" size="sm">{error}</Text>}
                <Group justify="space-between" mt="md">
                    {!isNew ? (
                        <Button color="gray" variant={confirmDelete ? "filled" : "outline"} onClick={handleDelete} loading={saving && confirmDelete}>
                            {confirmDelete ? "確定刪除？" : "刪除"}
                        </Button>
                    ) : <span />}
                    <Group>
                        <Button variant="outline" onClick={onClose}>取消</Button>
                        <Button type="submit" loading={saving && !confirmDelete}>儲存</Button>
                    </Group>
                </Group>
            </form>
        </Drawer>
    );
}
