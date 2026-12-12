import { useState } from "react";
import { TextInput } from "@mantine/core";
import { NextSeo } from "next-seo";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import Title from "@/components/title";
import Loading from "@/components/loading";
import OuterLink from "@/components/outerLink";
import AdminButton from "@/components/AdminButton";
import ContentEditDrawer from "@/components/ContentEditDrawer";
import { areaList } from "@/const/cities";
import { locationFields } from "@/const/content-fields";
import { LocationContent } from "@/types/content";
import { useContents } from "@/use/use-contents";
import { useContentEditor } from "@/use/use-content-editor";

/** 場地管理：活動與 workshop 的地點選單都來自這裡 */
export default function Locations() {
    const { items, isLoading, error } = useContents('locations')
    const editor = useContentEditor<LocationContent>()
    const [keyword, setKeyword] = useState('')

    const needle = keyword.trim().toLowerCase()
    const filtered = needle
        ? items.filter(l => l.name.toLowerCase().includes(needle) || l.id.toLowerCase().includes(needle))
        : items

    return (
        <>
            <NextSeo noindex={true} title="場地管理" />
            <ContentEditDrawer
                collection="locations"
                fields={locationFields}
                title="場地"
                deleteHint="刪除後選單裡就不會出現這個場地；已經使用這個場地的活動會保留原本的名稱與城市，不受影響。"
                {...editor.drawerProps}
            />
            <div className="flex justify-between items-center gap-4">
                <Title>場地管理</Title>
                {editor.canEdit && <AdminButton kind="add" onClick={() => editor.openCreate()}>新增場地</AdminButton>}
            </div>
            <p className="-mt-4 mb-6 text-sm text-gray-500">活動與 workshop 的地點選單都來自這份清單，共 {items.length} 個場地。</p>
            <TextInput className="mb-8 max-w-sm" placeholder="搜尋場地名稱或代號" value={keyword} onChange={e => setKeyword(e.currentTarget.value)} />
            {error && <p>資料讀取失敗</p>}
            {isLoading && <div className="flex justify-center my-12"><Loading /></div>}
            {areaList.map(area => {
                const list = filtered.filter(l => l.city === area.id)
                if (list.length === 0) return null
                return (
                    <section key={area.id} className="mb-12">
                        <h3 className="text-xl font-bold mb-4 border-b border-gray-300 pb-3">{area.name}（{list.length}）</h3>
                        <ul className="grid grid-cols-2 max-md:grid-cols-1 gap-x-8 gap-y-3">
                            {list.map(location => (
                                <li key={location.id} className="flex items-center justify-between gap-2">
                                    <div className="min-w-0">
                                        <OuterLink href={location.url}>{location.name}</OuterLink>
                                        {location.common && <span className="ml-2 rounded-full border border-red-400 px-2 text-xs text-red-500">常用</span>}
                                        <div className="text-xs text-gray-500 truncate">{location.id}</div>
                                    </div>
                                    {editor.canEdit && <AdminButton onClick={() => editor.openEdit(location)} />}
                                </li>
                            ))}
                        </ul>
                    </section>
                )
            })}
        </>
    )
}

export async function getServerSideProps({ locale }: { locale: any }) {
    return {
        props: {
            ...(await serverSideTranslations(locale, ['common'])),
        },
    }
}
