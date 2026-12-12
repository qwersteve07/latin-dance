import { useState } from "react";
import dayjs from "dayjs";
import { TextInput } from "@mantine/core";
import Loading from "@/components/loading";
import AdminButton from "@/components/AdminButton";
import DanceTypeBadge from "@/components/danceTypeBadge";
import { ClassLevelBadge } from "@/components/classLevelBadge";
import WorkshopDialog from "@/components/workshop-dialog/WorkshopDialog";
import { contentCityList } from "@/const/cities";
import { WorkshopContent } from "@/types/content";
import { useContents } from "@/use/use-contents";
import { useContentEditor } from "@/use/use-content-editor";
import { getLocate } from "@/utils/getLocate";
import { isUpcomingWorkshop, workshopDateRange } from "@/utils/workshop";

const cityName = (id?: string) => contentCityList.find((c) => c.id === (id || "all"))?.name || id;

/** 權限管理 › Workshop：所有地區的 workshop（含已結束的），在這裡新增 / 編輯 / 刪除 */
export default function WorkshopsPanel() {
    const { items, isLoading, error } = useContents("workshops");
    const editor = useContentEditor<WorkshopContent>();
    const [keyword, setKeyword] = useState("");

    const needle = keyword.trim().toLowerCase();
    const filtered = needle
        ? items.filter((w) => `${w.name?.tw || ""} ${w.name?.en || ""} ${w.type}`.toLowerCase().includes(needle))
        : items;
    const byDate = (a: WorkshopContent, b: WorkshopContent) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf();
    const upcoming = filtered.filter(isUpcomingWorkshop).sort(byDate);
    const past = filtered.filter((w) => !isUpcomingWorkshop(w)).sort((a, b) => byDate(b, a));

    const renderList = (title: string, list: WorkshopContent[], empty: string) => (
        <section className="mb-12">
            <h3 className="text-xl font-bold mb-4 border-b border-gray-300 pb-3">{title}（{list.length}）</h3>
            {list.length === 0 && <p className="text-sm text-gray-500">{empty}</p>}
            <ul className="flex flex-col gap-3">
                {list.map((w) => (
                    <li key={w.id} className="flex items-center justify-between gap-4 rounded-lg border border-border-main px-4 py-3">
                        <div className="flex min-w-0 flex-col gap-1.5">
                            <span className="font-medium">{w.name?.tw || w.name?.en || w.id}</span>
                            <span className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                                <DanceTypeBadge type={w.type} />
                                {w.level && <ClassLevelBadge level={w.level} />}
                                <span>{workshopDateRange(w)}{w.startAt ? `　${w.startAt}${w.endAt ? ` - ${w.endAt}` : ""}` : ""}</span>
                                {w.locate && <span>📍 {getLocate(w.locate)}</span>}
                                <span>顯示於：{cityName(w.city)}</span>
                            </span>
                        </div>
                        <AdminButton onClick={() => editor.openEdit(w)} />
                    </li>
                ))}
            </ul>
        </section>
    );

    return (
        <>
            <WorkshopDialog opened={editor.drawerProps.opened} onClose={editor.drawerProps.onClose} item={editor.drawerProps.item} />
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-gray-500">即將舉行的 workshop 會顯示在網站上方的 Upcoming Workshop 列表；過了結束日期就會自動隱藏。</p>
                <AdminButton kind="add" onClick={() => editor.openCreate()}>新增 Workshop</AdminButton>
            </div>
            <TextInput className="mb-8 max-w-sm" placeholder="搜尋名稱或舞種" value={keyword} onChange={(e) => setKeyword(e.currentTarget.value)} />
            {error && <p>資料讀取失敗</p>}
            {isLoading && <div className="flex justify-center my-12"><Loading /></div>}
            {!isLoading && (
                <>
                    {renderList("即將舉行", upcoming, needle ? `找不到「${keyword}」` : "目前沒有即將舉行的 workshop")}
                    {renderList("已結束", past, needle ? `找不到「${keyword}」` : "沒有已結束的 workshop")}
                </>
            )}
        </>
    );
}
