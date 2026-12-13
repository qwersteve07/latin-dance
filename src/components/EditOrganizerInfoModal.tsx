"use client";

import { CancelButton } from "@/components/dialog/DialogFrame";
import { useState, useEffect, useRef } from "react";
import { Plus, ImagePlus, Trash } from "lucide-react";
import {
    Link,
    LinkType,
    Organizer,
} from "@/types/organizer";
import { Checkbox, FileButton, Button, Group, Input, Modal, Select, Text, Textarea, TextInput } from "@mantine/core";
import { useUser } from "@/use/use-user";
import { areaList } from "@/const/cities";
import { LinkIcon } from "./OrganizerDetail";
import { isValidUrl } from "@/utils/validate";
import { useForm } from "@mantine/form";
import ThumbNail from "./thumbnail";

interface EditOrganizerInfoModalProps {
    organizer: Organizer,
    /** 新增主辦方（只有 superUser / user 會用到） */
    isNew?: boolean;
    opened: boolean;
    onClose: () => void;
    onSave: (organizer: Organizer) => void;
}

const linkList = [
    { value: 'facebook', label: 'facebook' },
    { value: 'instagram', label: 'instagram' },
    { value: 'youtube', label: 'youtube' },
    { value: 'website', label: 'website' },
    { value: 'location', label: 'location' },
]
export default function EditOrganizerInfoDialog({
    organizer,
    isNew = false,
    opened,
    onClose,
    onSave,
}: EditOrganizerInfoModalProps) {
    const [buttonLoading, setButtonLoading] = useState<boolean>(false)
    const [error, setError] = useState<string>("")
    const { isSU, userRole } = useUser()
    const canManage = isSU(userRole)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const thumbnailData = useRef<any>(null);

    const form = useForm({
        mode: 'uncontrolled',
        initialValues: {
            id: '',
            name: '',
            thumbnail: '',
            content: '',
            contentEn: '',
            city: 'taipei',
            hide: false,
            solo: false,
            links: [],
            newLinkType: 'instagram',
            newLinkUrl: '',
        },
        validate: {
            id: (value) => /^[a-z0-9][a-z0-9-]*$/.test(value) ? null : '只能是小寫英數與 -',
            name: (value) => value ? null : 'needed',
            content: (value) => value ? null : 'needed',
            links: {
                // @ts-expect-error don't want to fix
                url: (value: any) => isValidUrl(value) ? null : 'Not a valid url',
            },
            newLinkType: (value) => value ? null : 'needed',
            newLinkUrl: (value) => isValidUrl(value) ? null : 'Not a valid url',
        },
    });

    useEffect(() => {
        if (opened) {
            setError('')
            form.setValues({
                id: organizer.id || '',
                name: organizer.name || '',
                thumbnail: organizer.thumbnail || '',
                content: organizer.content || '',
                contentEn: organizer.contentEn || '',
                city: organizer.city || 'taipei',
                hide: Boolean(organizer.hide),
                solo: Boolean(organizer.solo),
                // @ts-expect-error don't want to fix
                links: organizer.links || [],
            })
        } else {
            setPreviewUrl('')
            thumbnailData.current = null
            form.reset();
        }
    }, [opened, organizer]);

    const handleSubmit = async () => {
        const { hasError: nameError } = form.validateField('name')
        const { hasError: contentError } = form.validateField('content')
        let linksError;
        form.getValues().links.forEach((_, index) => {
            const urlResult = form.validateField(`links.${index}.url`)
            if (urlResult.hasError) {
                linksError = true
            }
        })

        const idError = isNew && form.validateField('id').hasError
        if (idError || nameError || contentError || linksError) return

        try {
            setButtonLoading(true)

            // 沒有選新圖片就沿用原本的縮圖（原本每次儲存都會上傳空檔案，把縮圖洗掉）
            const thumbnailUrl = thumbnailData.current ? await uploadImage() : form.getValues().thumbnail

            const values = form.getValues()
            const newFormData = {
                ...organizer,
                ...(isNew && { id: values.id }),
                name: values.name,
                thumbnail: thumbnailUrl,
                content: values.content,
                contentEn: values.contentEn,
                links: values.links,
                // 地區 / 隱藏 / 獨立舞者只有 superUser / user 可以改
                ...(canManage && { city: values.city, hide: values.hide, solo: values.solo }),
            }


            await onSave(newFormData);
            setButtonLoading(false)
            onClose()
        } catch (e) {
            setButtonLoading(false)
            setError(e instanceof Error ? e.message : String(e))
            console.log(e)
        }

    };

    const renderSelectOption: any = ({ option }: { option: { value: LinkType, label: string } }) => (
        <Group flex="1" gap="xs">
            <LinkIcon type={option.value} />
            {option.label}
        </Group>
    );

    async function onSelectImage(file: any) {
        if (!file) return;

        const formData = new FormData();
        formData.append("file", file); // File object from input
        formData.append("fileName", file.name);
        thumbnailData.current = formData

        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
    }

    async function uploadImage(): Promise<string> {

        const privateKey = "private_vxrsHaS+udt8+fpp8iAdnAPYATI=";
        const auth = btoa(privateKey + ":");

        try {
            return await fetch('https://upload.imagekit.io/api/v1/files/upload', {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${auth}`,
                },
                body: thumbnailData.current,
            }).then(res => res.json()).then(res => res.url)
        } catch (e) {
            console.log(e)
            return ''
        }
    }

    return (
        <Modal
            size="xl"
            opened={opened}
            onClose={onClose}
            centered
            title={isNew ? <span className="font-bold">新增主辦單位</span> : <>編輯 <span className="font-bold">{organizer.name}</span></>}
        >
            <form className="space-y-3">
                <div className="flex justify-start items-center gap-3">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-secondary group border border-gray-200">
                        <FileButton accept="image/png,image/jpeg" onChange={onSelectImage}>
                            {(props) => <div {...props} className="h-full w-full bg-slate-500/60 absolute z-10 flex justify-center items-center group-hover:opacity-100 opacity-0 cursor-pointer"><ImagePlus /></div>}
                        </FileButton>
                        <TextInput
                            className="hidden"
                            key={form.key('thumbnail')}
                            {...form.getInputProps('thumbnail')}
                        />
                        {(previewUrl || form.getValues().thumbnail) && (
                            <ThumbNail
                                url={previewUrl || form.getValues().thumbnail}
                                name={form.getValues().thumbnail}
                            />
                        )}
                    </div>
                    <div className="flex flex-col gap-1 flex-1">
                        {isNew && <TextInput
                            withAsterisk
                            label="代號（id）"
                            description="小寫英數與 -，例如 flow-taipei。主辦方帳號的 role 要設成這個值才能編輯自己的資料"
                            key={form.key('id')}
                            {...form.getInputProps('id')}
                        />}
                        <TextInput
                            withAsterisk
                            label="名稱"
                            key={form.key('name')}
                            {...form.getInputProps('name')}
                        />
                    </div>
                </div>
                <div className="flex flex-col gap-1">
                    <Textarea
                        withAsterisk
                        label="描述"
                        placeholder="關於此團隊的描述"
                        rows={5}
                        key={form.key('content')}
                        {...form.getInputProps('content')}
                    />
                    <Textarea
                        label="描述（English）"
                        description="沒填時英文版會顯示中文描述"
                        rows={4}
                        key={form.key('contentEn')}
                        {...form.getInputProps('contentEn')}
                    />
                </div>
                {canManage && (
                    <div className="flex items-end gap-4 flex-wrap">
                        <Select
                            label="地區"
                            allowDeselect={false}
                            data={areaList.map(item => ({ value: item.id, label: item.name }))}
                            key={form.key('city')}
                            {...form.getInputProps('city')}
                        />
                        <Checkbox label="獨立舞者" key={form.key('solo')} {...form.getInputProps('solo', { type: 'checkbox' })} />
                        <Checkbox label="隱藏（不顯示在列表）" key={form.key('hide')} {...form.getInputProps('hide', { type: 'checkbox' })} />
                    </div>
                )}
                <div className="flex flex-col gap-1">
                    <Input.Label className="font-bold">連結</Input.Label>
                    {form.getValues().links.map((link: Link, index) => (
                        <div key={index} className="flex items-center gap-2">
                            <div className="flex h-9 w-9 items-center justify-center rounded-md">
                                <LinkIcon type={link.type} className="text-gray-500" />
                            </div>
                            <TextInput
                                placeholder="URL"
                                className="flex-1"
                                {...form.getInputProps(`links.${index}.url`)}
                            />
                            <Button
                                variant="subtle"
                                color="gray"
                                onClick={() => form.removeListItem('links', index)}
                            >
                                <Trash className="h-4 w-4" />
                            </Button>
                        </div>
                    ))}
                    <div className="flex gap-2 mt-2">
                        <Select
                            allowDeselect={false}
                            className="w-32"
                            data={linkList}
                            renderOption={renderSelectOption}
                            key={form.key('newLinkType')}
                            {...form.getInputProps('newLinkType')}
                        />
                        <TextInput
                            placeholder="URL"
                            className="flex-1"
                            key={form.key('newLinkUrl')}
                            {...form.getInputProps('newLinkUrl')}
                        />
                        <Button
                            variant="light"
                            onClick={() => {
                                const newLinkTypeResult = form.validateField('newLinkType')
                                const newLinkUrlResult = form.validateField('newLinkUrl')
                                if (newLinkTypeResult.hasError || newLinkUrlResult.hasError) {
                                    return
                                }
                                const type = form.getValues().newLinkType
                                const url = form.getValues().newLinkUrl
                                form.insertListItem('links', { type, url })
                                form.setFieldValue('newLinkType', 'instagram')
                                form.setFieldValue('newLinkUrl', '')
                            }}
                        >
                            <Plus className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
                {error && <Text c="red" size="sm">{error}</Text>}
                <div className="flex justify-end items-center">

                    <div className="w-1/2 flex gap-3">
                        <CancelButton fullWidth onClick={onClose} />
                        <Button fullWidth size="md" radius="md" onClick={handleSubmit} loading={buttonLoading}>儲存</Button>
                    </div>
                </div>
            </form>
        </Modal>
    );
}
