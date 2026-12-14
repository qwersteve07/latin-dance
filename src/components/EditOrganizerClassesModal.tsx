"use client";

import { useEffect, useState } from "react";
import { Select, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { GripVertical } from "lucide-react";
import { ReactSortable } from "react-sortablejs";
import { v4 as uuidv4 } from "uuid";
import { DanceClass, Organizer } from "@/types/organizer";
import { danceLevel, simpleDanceTypes, weekdays } from "@/const/dance";
import DialogFrame, { FooterActions, Hint, RemoveItemButton } from "@/components/dialog/DialogFrame";
import { AddItemButton, selectPop } from "@/components/organizer-dialog/shared";

interface EditOrganizerDialogProps {
    opened: boolean;
    organizer: Organizer,
    onClose: () => void;
    onSave: (organizer: Organizer) => void;
}

/** 排序套件需要每列有穩定的 id，存檔時拿掉 */
type ClassItem = DanceClass & { id: string }

const TYPE_OPTIONS = simpleDanceTypes.map(t => ({ value: t, label: t[0].toUpperCase() + t.slice(1) }))
const LEVEL_OPTIONS = danceLevel.map(l => ({ value: l, label: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", "open-lv": "Open Levels" }[l] }))
const newClass = (): ClassItem => ({ id: uuidv4(), weekday: "monday", time: "", name: "", type: "salsa", level: "beginner" })

export default function EditOrganizerClassesDialog({ organizer, opened, onClose, onSave }: EditOrganizerDialogProps) {
    const [saving, setSaving] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState("")

    const form = useForm<{ classes: ClassItem[] }>({
        mode: "controlled",
        initialValues: { classes: [] },
        validate: {
            classes: {
                time: value => value.trim() ? null : "請填時間",
                name: value => value.trim() ? null : "請填名稱",
            },
        },
    });
    const classes = form.getValues().classes

    useEffect(() => {
        if (!opened) return
        form.setValues({ classes: (organizer.classes || []).map(c => ({ ...c, id: uuidv4() })) })
        form.clearErrors()
        setError("")
        setSubmitted(false)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [opened, organizer]);

    const err = (k: string) => (submitted ? (form.errors[k] as string | undefined) : undefined)
    const setField = (index: number, key: keyof DanceClass, value: string | null) => value !== null && form.setFieldValue(`classes.${index}.${key}`, value)

    const handleSubmit = async (v: { classes: ClassItem[] }) => {
        setSaving(true)
        setError("")
        try {
            await onSave({
                ...organizer,
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                classes: v.classes.map(({ id, ...rest }) => ({ ...rest, time: rest.time.trim(), name: rest.name.trim() })),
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
            title={`編輯 ${organizer.name} 課程`}
            onSubmit={e => { setSubmitted(true); form.onSubmit(handleSubmit)(e) }}
            footer={
                <FooterActions status={error && <span className="text-sm font-medium text-[var(--se-accent)]">{error}</span>} onClose={onClose} saving={saving} missing={0} submitLabel="儲存" />
            }
        >
            <div className="flex flex-col gap-3">
                {classes.length === 0 ? <Hint>還沒有課程</Hint> : classes.length > 1 && <Hint>拖曳左側把手可以調整順序</Hint>}
                <ReactSortable list={classes} setList={list => form.setFieldValue("classes", list.map(({ id, weekday, time, name, type, level }) => ({ id, weekday, time, name, type, level })))}
                    handle=".handle" className="flex flex-col gap-3" animation={150}>
                    {classes.map((c, index) => (
                        <div key={c.id} className="flex items-start gap-2 rounded-[12px] border border-[var(--se-line)] bg-[var(--se-surface)] p-3 max-sm:pl-1.5">
                            <div className="handle flex h-[42px] w-6 shrink-0 cursor-grab items-center justify-center text-[var(--se-text-4)] active:cursor-grabbing" aria-label="拖曳排序">
                                <GripVertical className="h-4 w-4" aria-hidden />
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                                <div className="grid grid-cols-[132px_minmax(0,1fr)] gap-2 max-sm:grid-cols-2">
                                    <Select aria-label="星期" size="md" radius={10} allowDeselect={false} data={weekdays} comboboxProps={selectPop}
                                        value={c.weekday} onChange={v => setField(index, "weekday", v)} />
                                    <TextInput aria-label="時間" size="md" radius={10} placeholder="7:00 - 8:00 PM"
                                        value={c.time} onChange={e => setField(index, "time", e.currentTarget.value)} error={err(`classes.${index}.time`)} />
                                </div>
                                <div className="grid grid-cols-[minmax(0,1fr)_132px_148px] gap-2 max-sm:grid-cols-2">
                                    <TextInput aria-label="課程名稱" className="max-sm:col-span-2" size="md" radius={10} placeholder="課程名稱"
                                        value={c.name} onChange={e => setField(index, "name", e.currentTarget.value)} error={err(`classes.${index}.name`)} />
                                    <Select aria-label="舞種" size="md" radius={10} allowDeselect={false} data={TYPE_OPTIONS} comboboxProps={selectPop}
                                        value={c.type} onChange={v => setField(index, "type", v)} />
                                    <Select aria-label="程度" size="md" radius={10} allowDeselect={false} data={LEVEL_OPTIONS} comboboxProps={selectPop}
                                        value={c.level} onChange={v => setField(index, "level", v)} />
                                </div>
                            </div>
                            <div className="flex h-[42px] items-center">
                                <RemoveItemButton label="刪除課程" onClick={() => form.removeListItem("classes", index)} />
                            </div>
                        </div>
                    ))}
                </ReactSortable>
                <AddItemButton onClick={() => form.insertListItem("classes", newClass())}>新增課程</AddItemButton>
            </div>
        </DialogFrame>
    );
}
