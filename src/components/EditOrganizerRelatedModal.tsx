"use client";

import { useEffect, useState } from "react";
import { Textarea, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { v4 as uuidv4 } from "uuid";
import { Link, Organizer } from "@/types/organizer";
import { isValidUrl } from "@/utils/validate";
import DialogFrame, { FooterActions, FooterStatus, Label, SectionTitle } from "@/components/dialog/DialogFrame";
import { LinksEditor, ThumbnailPicker, uploadImage } from "@/components/organizer-dialog/shared";

interface EditOrganizerRelatedModalProps {
    organizer: Organizer,
    relatedId?: string,
    opened: boolean;
    onClose: () => void;
    onSave: (organizer: Organizer) => void;
}

type Values = {
    id: string;
    name: string;
    thumbnail: string;
    content: string;
    links: Link[];
};

export default function EditOrganizerRelatedDialog({ organizer, relatedId, opened, onClose, onSave }: EditOrganizerRelatedModalProps) {
    const [saving, setSaving] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState("")
    const [imageFile, setImageFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState("")
    const target = relatedId ? organizer.related.find(r => r.id === relatedId) : undefined
    const isNew = !target

    const form = useForm<Values>({
        mode: "controlled",
        initialValues: { id: "", name: "", thumbnail: "", content: "", links: [] },
        validate: {
            name: value => value.trim() ? null : "請填名稱",
            content: value => value.trim() ? null : "請填描述",
            links: { url: value => isValidUrl(value) ? null : "網址格式不正確" },
        },
    });
    const values = form.getValues()

    useEffect(() => {
        if (!opened) return
        form.setValues(target
            ? { id: target.id, name: target.name, thumbnail: target.thumbnail || "", content: target.content, links: target.links.map(l => ({ ...l })) }
            // 每次新增都給新的 id，不然同一次瀏覽連續新增會重複
            : { id: uuidv4(), name: "", thumbnail: "", content: "", links: [] })
        form.clearErrors()
        setError("")
        setSubmitted(false)
        setImageFile(null)
        setPreviewUrl("")
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, relatedId]);

    const missing = [!values.name.trim(), !values.content.trim()].filter(Boolean).length
    const err = (k: string) => (submitted ? (form.errors[k] as string | undefined) : undefined)

    const save = async (data: Organizer) => {
        setSaving(true)
        setError("")
        try {
            await onSave(data)
            onClose()
        } catch (e) {
            setError(e instanceof Error ? e.message : String(e))
        } finally {
            setSaving(false)
        }
    }

    const handleSubmit = async (v: Values) => {
        setSaving(true)
        let thumbnail = v.thumbnail
        try {
            // 沒有選新圖片就沿用原本的縮圖
            if (imageFile) thumbnail = await uploadImage(imageFile)
        } catch (e) {
            setSaving(false)
            setError(e instanceof Error ? e.message : String(e))
            return
        }
        const related = { id: v.id, name: v.name.trim(), thumbnail, content: v.content, links: v.links.map(l => ({ ...l, url: l.url.trim() })) }
        await save({
            ...organizer,
            related: isNew ? [...organizer.related, related] : organizer.related.map(r => (r.id === v.id ? related : r)),
        })
    };

    return (
        <DialogFrame
            opened={opened}
            onClose={onClose}
            title={isNew ? "新增關聯" : `編輯 ${target.name}`}
            onSubmit={e => { setSubmitted(true); form.onSubmit(handleSubmit)(e) }}
            footer={
                <FooterActions
                    status={<FooterStatus missing={missing} error={error} />}
                    onClose={onClose}
                    onDelete={isNew ? undefined : () => save({ ...organizer, related: organizer.related.filter(r => r.id !== relatedId) })}
                    deleteHint={`會從 ${organizer.name} 移除這個關聯`}
                    saving={saving}
                    missing={missing}
                    submitLabel={isNew ? "新增關聯" : "儲存"}
                />
            }
        >
            <div className="flex items-start gap-5 max-sm:flex-col">
                <ThumbnailPicker
                    url={previewUrl || values.thumbnail}
                    name={values.name}
                    onSelect={file => { setImageFile(file); setPreviewUrl(URL.createObjectURL(file)) }}
                />
                <TextInput className="w-full min-w-0 flex-1" label={<Label required>名稱</Label>} size="lg" radius={10}
                    {...form.getInputProps("name")} error={err("name")} />
            </div>
            <Textarea label={<Label required>描述</Label>} placeholder="關於這個關聯的介紹" size="lg" radius={10} autosize minRows={5}
                {...form.getInputProps("content")} error={err("content")} />

            <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
                <SectionTitle>連結</SectionTitle>
                <LinksEditor links={values.links} onChange={links => form.setFieldValue("links", links)} errorAt={i => err(`links.${i}.url`)} />
            </div>
        </DialogFrame>
    );
}
