import { fetcher } from "@/utils/fetcher";
import { ActionIcon, Button, Select, Text, Textarea, TextInput, MultiSelect, Checkbox, Drawer } from "@mantine/core";
import { X } from "lucide-react";
import { DatePickerInput, TimeInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useEffect, useRef, useState, } from "react";
import useSWR, { useSWRConfig } from "swr";
import Image from "next/image";
import { danceTypes } from "@/const/dance";
import { useDay } from "@/use/use-day";
import { useAppState } from "@/store/appState";
import { useAppStore } from "@/store/appStore";
import { findLocate, getLocate, getLocateCity } from "@/utils/getLocate";
import { useUser } from "@/use/use-user";
import { Event } from "@/types/event";
import { getHost } from "@/utils/getHost";
import { locationDescription, locationOptions } from "@/const/content-fields";
import { contentsKey, useContents } from "@/use/use-contents";
import { matchesCity } from "@/const/cities";
import { EventTemplateContent } from "@/types/content";

// 模板會帶入的欄位（日期、取消狀態每次不同，不存進模板）
const TEMPLATE_FIELDS = ['title', 'host', 'locate', 'startAt', 'endAt', 'rate', 'types', 'fee', 'content', 'note', 'eventUrl'] as const

function EventEditModal({ opened, onClose, id, defaultData }: { opened: boolean, onClose: () => void, id: string, defaultData: any }) {
    const [loading, setLoading] = useState(false)
    // 舊活動自填的地址（不在場地清單裡），編輯時提示使用者改選場地
    const [unlistedLocate, setUnlistedLocate] = useState('')
    const startAtRef = useRef<HTMLInputElement>(null);
    const endAtRef = useRef<HTMLInputElement>(null);
    const { data, error, isLoading } = useSWR(id ? `/social-dance/events/${id}` : null, fetcher);
    const { mutate } = useSWRConfig()
    const dayjs = useDay()
    const appStore = useAppStore()
    const appState = useAppState()
    const { userRole, isSU } = useUser()
    const { items: templates } = useContents('event-templates')
    const [templateSaving, setTemplateSaving] = useState(false)
    const [templateMessage, setTemplateMessage] = useState('')

    const form = useForm({
        mode: 'controlled',
        initialValues: {
            date: '',
            title: '',
            host: '',
            locate: '',
            startAt: '',
            endAt: '',
            rate: '',
            types: [],
            fee: '',
            canceled: false,
            content: '',
            note: '',
            eventUrl: '',
        },
        validate: {
            date: (value) => value ? null : 'needed',
            title: (value) => value ? null : 'needed',
            // 只能選場地清單裡的場地；清單沒有的請先到「場地管理」新增
            locate: (value) => findLocate(value) ? null : '請選擇場地',
            startAt: (value) => value ? null : 'needed',
            endAt: (value) => value ? null : 'needed',
            types: (value) => value.length !== 0 ? null : 'needed',
        },
    });

    useEffect(() => {
        setTemplateMessage('')
        if (opened) {
            if (id) {
                mutate(`/social-dance/events/${id}`)
            } else {
                setUnlistedLocate('')
                form.setValues({
                    ...defaultData,
                    host: defaultData.host ? defaultData.host : userRole,
                    locate: findLocate(defaultData.locate || '') ? defaultData.locate : '',
                })
            }
        } else {
            setUnlistedLocate('')
            form.reset();
        }
    }, [opened, id, defaultData])

    useEffect(() => {
        if (!data) return

        if (Object.keys(data).length === 0) return

        const listed = Boolean(findLocate(data.result.locate))
        setUnlistedLocate(listed ? '' : getLocate(data.result.locate, data.result.locateName))
        form.setValues({
            ...data.result,
            date: dayjs(data.result.date).toDate() as any,
            locate: listed ? data.result.locate : '',
        });

    }, [data])

    // 只列出目前地區的模板（依場地所在城市）；主辦方帳號只看得到自己的模板
    const filteredEventsTemplate = () => {
        return templates.filter(t => {
            if (!matchesCity(getLocateCity(t.locate, t.city), appStore.currentCity)) return false
            return isSU(userRole) || t.host === userRole
        })
    }

    const canManageTemplate = (template: EventTemplateContent) => isSU(userRole) || template.host === userRole

    // 帶入模板：只覆蓋模板的欄位，已選的日期保留
    const applyTemplate = (template: EventTemplateContent) => {
        setTemplateMessage('')
        const values: Record<string, any> = {}
        TEMPLATE_FIELDS.forEach(key => { values[key] = template[key] ?? (key === 'types' ? [] : '') })
        values.locate = findLocate(template.locate) ? template.locate : ''
        form.setValues(values)
    }

    async function templateRequest(url: string, options: RequestInit) {
        const result = await fetcher(url, options)
        if (!result || result.error) throw new Error(result?.error || '模板儲存失敗')
        await mutate(contentsKey('event-templates'), { result: result.result }, { revalidate: false })
    }

    // 把目前表單存成模板；同一個主辦單位已有同名模板時詢問是否覆蓋
    const handleSaveTemplate = async () => {
        setTemplateMessage('')
        const { hasError: titleError } = form.validateField('title')
        const { hasError: locateError } = form.validateField('locate')
        if (titleError || locateError) {
            setTemplateMessage('存為模板需要先填活動名稱並選擇場地')
            return
        }

        const values = form.getValues()
        const venue = findLocate(values.locate)!
        const template: Record<string, any> = { city: venue.city }
        TEMPLATE_FIELDS.forEach(key => { template[key] = values[key] ?? (key === 'types' ? [] : '') })
        template.title = values.title.trim()

        const existing = templates.find(t => t.host === template.host && t.title.trim() === template.title)
        if (existing && !window.confirm(`已經有模板「${existing.title}」，要用目前的內容覆蓋嗎？`)) return

        setTemplateSaving(true)
        try {
            if (existing) {
                await templateRequest(`${contentsKey('event-templates')}/${encodeURIComponent(existing.id)}`, {
                    method: 'PUT',
                    body: JSON.stringify({ ...existing, ...template }),
                })
            } else {
                await templateRequest(contentsKey('event-templates'), { method: 'POST', body: JSON.stringify(template) })
            }
            setTemplateMessage(`已存為模板「${template.title}」`)
        } catch (e) {
            setTemplateMessage(e instanceof Error ? e.message : '模板儲存失敗')
        } finally {
            setTemplateSaving(false)
        }
    }

    const handleDeleteTemplate = async (template: EventTemplateContent) => {
        if (!window.confirm(`確定刪除模板「${template.title}」？`)) return
        try {
            await templateRequest(`${contentsKey('event-templates')}/${encodeURIComponent(template.id)}`, { method: 'DELETE' })
            setTemplateMessage(`已刪除模板「${template.title}」`)
        } catch (e) {
            setTemplateMessage(e instanceof Error ? e.message : '模板刪除失敗')
        }
    }

    const filteredOrganizer = () => {
        if (isSU(userRole)) return appState.organizers

        return appState.organizers.filter((o: any) => {
            return o.id === userRole
        })
    }

    const handleSubmit = async (values: typeof form.values) => {
        setLoading(true)
        // 驗證已確保是場地清單裡的場地
        const venue = findLocate(values.locate)!

        const confirmedValues: Event = {
            date: dayjs(values.date).format('YYYY-MM-DDT00:00:00'),
            title: values.title,
            host: values.host,
            hostName: getHost(values.host),
            locate: venue.id,
            locateName: venue.name,
            area: venue.city,
            startAt: values.startAt,
            endAt: values.endAt,
            rate: values.rate,
            types: values.types,
            fee: values.fee,
            canceled: values.canceled,
            content: values.content,
            note: values.note,
            eventUrl: values.eventUrl,
        }

        try {
            const result = !id
                ? await fetcher(`/social-dance/events`, {
                    method: 'POST',
                    body: JSON.stringify(confirmedValues)
                })
                : await fetcher(`/social-dance/events/${id}`, {
                    method: 'PUT',
                    body: JSON.stringify(confirmedValues)
                })
            if (result?.error) throw new Error(result.error)
            // 更新日曆畫面（各月份的 SWR key 都重新抓）
            mutate((key) => typeof key === 'string' && key.startsWith('/social-dance/events'))
            onClose()
        } catch (e) {
            console.log(e)
            alert(e instanceof Error ? e.message : '儲存失敗')
        } finally {
            setLoading(false)
        }
    };

    const startAtPickerControl = (
        <ActionIcon variant="subtle" color="gray" onClick={() => startAtRef.current?.showPicker()}>
            <Image
                src='/icon-clock.svg'
                alt="clock"
                width="16"
                height="16"
            />
        </ActionIcon>
    );

    const endAtPickerControl = (
        <ActionIcon variant="subtle" color="gray" onClick={() => endAtRef.current?.showPicker()}>
            <Image
                src='/icon-clock.svg'
                alt="clock"
                width="16"
                height="16"
            />
        </ActionIcon>
    );


    if (error || isLoading) return <div></div>;

    return (
        <Drawer position="right" opened={opened} onClose={onClose}>
            {!id && <div className="mb-6">
                <p className="text-sm font-bold mb-2">活動模板 <span className="font-normal text-xs text-gray-500">點一下帶入內容（日期不變）</span></p>
                {filteredEventsTemplate().length === 0 && <p className="text-xs text-gray-500">這個地區還沒有模板，填好表單後可以按「存為模板」</p>}
                <div className="flex justify-start items-center flex-wrap gap-2">
                    {filteredEventsTemplate().map(template => (
                        <div key={template.id} className="group flex items-center gap-1 cursor-pointer transition hover:bg-background-third hover:border-red-500 rounded-full pl-3 pr-2 py-1 border text-sm"
                            onClick={() => applyTemplate(template)}>
                            {template.title}
                            {canManageTemplate(template) && (
                                <button type="button" aria-label={`刪除模板 ${template.title}`}
                                    className="rounded-full p-0.5 text-gray-400 hover:text-red-500 hover:bg-background-sub"
                                    onClick={(e) => { e.stopPropagation(); handleDeleteTemplate(template) }}>
                                    <X className="h-3 w-3" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            </div>}
            <form className="flex flex-col gap-4" onSubmit={form.onSubmit(handleSubmit)} >
                <div className="flex justify-start items-center">
                    <Checkbox
                        label="本次取消"
                        key={form.key('canceled')}
                        {...form.getInputProps('canceled', { type: 'checkbox' })} />
                </div>
                <DatePickerInput
                    withAsterisk
                    label="日期"
                    valueFormat="YYYY/MM/DD"
                    key={form.key('date')}
                    {...form.getInputProps('date')}
                />
                <TextInput
                    withAsterisk
                    label="活動名稱"
                    key={form.key('title')}
                    {...form.getInputProps('title')}
                />
                <Select
                    label="主辦單位"
                    searchable
                    data={filteredOrganizer().map((item: any) => ({ ...item, value: item.id, label: item.name }))}
                    key={form.key('host')}
                    {...form.getInputProps('host')}
                />
                <Select
                    withAsterisk
                    label="活動地點"
                    description={unlistedLocate
                        ? `原本的地點「${unlistedLocate}」不在場地清單，請改選場地（清單沒有的請先新增場地）`
                        : locationDescription(appStore.currentCity)}
                    placeholder="搜尋場地名稱"
                    data={locationOptions(appState.locations, appStore.currentCity, form.values.locate)}
                    searchable
                    nothingFoundMessage="找不到這個場地"
                    key={form.key('locate')}
                    {...form.getInputProps('locate')}
                />
                <TimeInput label="開始時間"
                    withAsterisk
                    ref={startAtRef}
                    rightSection={startAtPickerControl}
                    key={form.key('startAt')}
                    {...form.getInputProps('startAt')}
                />
                <TimeInput label="結束時間"
                    withAsterisk
                    ref={endAtRef}
                    key={form.key('endAt')}
                    rightSection={endAtPickerControl}
                    {...form.getInputProps('endAt')}
                />
                <TextInput label="比率"
                    key={form.key('rate')}
                    {...form.getInputProps('rate')} />
                <MultiSelect
                    withAsterisk
                    label="舞種"
                    placeholder="Pick types"
                    data={danceTypes}
                    key={form.key('types')}
                    {...form.getInputProps('types')}
                />
                <TextInput label="費用"
                    key={form.key('fee')}
                    {...form.getInputProps('fee')} />

                <Textarea label="活動內容"
                    key={form.key('content')}
                    {...form.getInputProps('content')}
                />
                <Textarea label="備註"
                    key={form.key('note')}
                    {...form.getInputProps('note')}
                />
                <TextInput label="連結"
                    key={form.key('eventUrl')}
                    {...form.getInputProps('eventUrl')}
                />
                {templateMessage && <Text size="sm" c="dimmed">{templateMessage}</Text>}
                <div className="flex gap-2">
                    {!id && <Button variant="outline" className="flex-1" loading={templateSaving} onClick={handleSaveTemplate}>存為模板</Button>}
                    <Button type="submit" className="flex-1" loading={loading}>儲存</Button>
                </div>
            </form>
        </Drawer >
    );
}

export default EventEditModal