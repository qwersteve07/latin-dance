"use client";

import { useEffect, useState } from "react";
import { Checkbox, Textarea, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { Link, Organizer } from "@/types/organizer";
import { useUser } from "@/use/use-user";
import { areaList } from "@/const/cities";
import { isValidUrl } from "@/utils/validate";
import DialogFrame, { FooterActions, FooterStatus, Hint, Label, SectionTitle, hintBelow } from "@/components/dialog/DialogFrame";
import ChipButton from "@/components/event-dialog/ChipButton";
import { LinksEditor, ThumbnailPicker, uploadImage } from "@/components/organizer-dialog/shared";

interface EditOrganizerInfoModalProps {
    organizer: Organizer,
    /** 新增主辦方（只有 superUser / user 會用到） */
    isNew?: boolean;
    opened: boolean;
    onClose: () => void;
    onSave: (organizer: Organizer) => void;
}

type Values = {
    id: string;
    name: string;
    thumbnail: string;
    content: string;
    contentEn: string;
    city: string;
    hide: boolean;
    solo: boolean;
    links: Link[];
};

export default function EditOrganizerInfoDialog({ organizer, isNew = false, opened, onClose, onSave }: EditOrganizerInfoModalProps) {
    const [saving, setSaving] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState("")
    const { isSU, userRole } = useUser()
    const canManage = isSU(userRole)
    const [imageFile, setImageFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState("")

    const form = useForm<Values>({
        mode: "controlled",
        initialValues: { id: "", name: "", thumbnail: "", content: "", contentEn: "", city: "taipei", hide: false, solo: false, links: [] },
        validate: {
            id: value => !isNew || /^[a-z0-9][a-z0-9-]*$/.test(value) ? null : "只能是小寫英數與 -",
            name: value => value.trim() ? null : "請填名稱",
            content: value => value.trim() ? null : "請填描述",
            links: { url: value => isValidUrl(value) ? null : "網址格式不正確" },
        },
    });
    const values = form.getValues()

    useEffect(() => {
        if (!opened) return
        form.setValues({
            id: organizer.id || "",
            name: organizer.name || "",
            thumbnail: organizer.thumbnail || "",
            content: organizer.content || "",
            contentEn: organizer.contentEn || "",
            city: organizer.city || "taipei",
            hide: Boolean(organizer.hide),
            solo: Boolean(organizer.solo),
            links: organizer.links ? organizer.links.map(l => ({ ...l })) : [],
        })
        form.clearErrors()
        setError("")
        setSubmitted(false)
        setImageFile(null)
        setPreviewUrl("")
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, organizer]);

    const missing = [isNew && !values.id.trim(), !values.name.trim(), !values.content.trim()].filter(Boolean).length
    const err = (k: string) => (submitted ? (form.errors[k] as string | undefined) : undefined)

    const handleSubmit = async (v: Values) => {
        setSaving(true)
        setError("")
        try {
            // 沒有選新圖片就沿用原本的縮圖
            const thumbnail = imageFile ? await uploadImage(imageFile) : v.thumbnail
            await onSave({
                ...organizer,
                ...(isNew && { id: v.id }),
                name: v.name.trim(),
                thumbnail,
                content: v.content,
                contentEn: v.contentEn,
                links: v.links.map(l => ({ ...l, url: l.url.trim() })),
                // 地區 / 隱藏 / 獨立舞者只有 superUser / user 可以改
                ...(canManage && { city: v.city, hide: v.hide, solo: v.solo }),
            })
            onClose()
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e))
        } finally {
            setSaving(false)
        }
    };

    return (
        <DialogFrame
            opened={opened}
            onClose={onClose}
            title={isNew ? "新增主辦單位" : `編輯 ${organizer.name}`}
            onSubmit={e => { setSubmitted(true); form.onSubmit(handleSubmit)(e) }}
            footer={
                <FooterActions status={<FooterStatus missing={missing} error={error} />} onClose={onClose} saving={saving} missing={missing} submitLabel={isNew ? "新增主辦單位" : "儲存"} />
            }
        >
            <div className="flex items-start gap-5 max-sm:flex-col">
                <ThumbnailPicker
                    url={previewUrl || values.thumbnail}
                    name={values.name}
                    onSelect={file => { setImageFile(file); setPreviewUrl(URL.createObjectURL(file)) }}
                />
                <div className="flex w-full min-w-0 flex-1 flex-col gap-4">
                    {isNew && (
                        <TextInput label={<Label required>代號（id）</Label>} placeholder="例如 flow-taipei" size="md" radius={10}
                            description="小寫英數與 -。主辦方帳號的角色要設成這個值，才能編輯自己的資料" {...hintBelow}
                            {...form.getInputProps("id")} error={err("id")} />
                    )}
                    <TextInput label={<Label required>名稱</Label>} size="md" radius={10} {...form.getInputProps("name")} error={err("name")} />
                </div>
            </div>
            <Textarea label={<Label required>描述（中文）</Label>} placeholder="關於這個團隊的介紹" size="md" radius={10} autosize minRows={5}
                {...form.getInputProps("content")} error={err("content")} />
            <Textarea label={<Label>描述（English）</Label>} placeholder="沒填時英文版顯示中文" size="md" radius={10} autosize minRows={3}
                {...form.getInputProps("contentEn")} />

            <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
                <SectionTitle>連結</SectionTitle>
                <LinksEditor links={values.links} onChange={links => form.setFieldValue("links", links)} errorAt={i => err(`links.${i}.url`)} />
            </div>

            {canManage && (
                <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
                    <SectionTitle>顯示設定</SectionTitle>
                    <div className="flex flex-col gap-2">
                        <Label>地區</Label>
                        <div className="flex flex-wrap gap-2">
                            {areaList.map(a => (
                                <ChipButton key={a.id} on={values.city === a.id} onClick={() => form.setFieldValue("city", a.id)}>{a.name}</ChipButton>
                            ))}
                        </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
                        <CheckRow label="獨立舞者" {...form.getInputProps("solo", { type: "checkbox" })} />
                        <CheckRow label="隱藏" hint="不顯示在列表" {...form.getInputProps("hide", { type: "checkbox" })} />
                    </div>
                </div>
            )}
        </DialogFrame>
    );
}

/** 整列可點的勾選框，樣式同 ContentEditDialog */
function CheckRow({ label, hint, ...props }: { label: string; hint?: string; checked?: boolean; onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
    return (
        <label className="flex min-h-[42px] cursor-pointer select-none items-center gap-3 rounded-[10px] border border-[var(--se-line)] px-3.5">
            <Checkbox color="red" checked={props.checked} onChange={props.onChange} />
            <span className="font-medium">{label}</span>
            {hint && <Hint>{hint}</Hint>}
        </label>
    );
}
