import { useState } from "react";
import {
    ChevronDown,
    ChevronRight,
} from "lucide-react";
import dayjs from "dayjs";
import { useTranslation } from "next-i18next";
import { WorkshopContent } from "@/types/content";
import DanceTypeBadge from "./danceTypeBadge";
import WorkshopModal from "./workshopModal";
import { useDisclosure } from "@mantine/hooks";
import DanceTypeCube from "./danceTypeCube";
import { DanceType } from "@/types/danceTypes";
import { useContents } from "@/use/use-contents";
import { useContentEditor } from "@/use/use-content-editor";
import { useLocalized } from "@/use/use-localized";
import { workshopFields } from "@/const/content-fields";
import ContentEditDrawer from "./ContentEditDrawer";
import AdminButton from "./AdminButton";
import { useAppState } from "@/store/appState";
import { useAppStore } from "@/store/appStore";

// 過了結束日（沒填就是開始日）才從列表消失
const isUpcoming = (ws: WorkshopContent) =>
    !dayjs(ws.endDate || ws.date).isBefore(dayjs(), "day");

export function WorkshopBanner() {
    const [selectedWorkshop, setSelectedWorkshop] = useState<WorkshopContent | null>(
        null
    );
    const [expanded, setExpanded] = useState(false);
    const [workshopModalOpened, { open: openWorkshopModal, close: closeWorkshopModal }] = useDisclosure(false);
    const { t } = useTranslation('common')
    const { cityItems } = useContents('workshops')
    const editor = useContentEditor<WorkshopContent>()
    const locations = useAppState(state => state.locations)
    const currentCity = useAppStore(state => state.currentCity)

    const workshops = cityItems
        .filter(isUpcoming)
        .sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf())
    const total = workshops.length;

    const workshopCatagsObj = Object.groupBy(workshops, ({ type }: { type: string }) => type)
    const workshopCatagsArr = Object.entries(workshopCatagsObj).map((ws) => {
        return {
            name: ws[0] as DanceType,
            counts: ws[1] ? ws[1].length : 1
        }
    })

    // 沒有 workshop 時一般使用者看不到 banner；管理者仍要看得到才能新增
    if (total === 0 && !editor.canEdit) return <></>;

    return (
        <>
            <WorkshopModal
                data={selectedWorkshop}
                opened={workshopModalOpened}
                onClose={closeWorkshopModal}
            />
            {editor.canEdit && <ContentEditDrawer collection="workshops" fields={workshopFields(locations, currentCity, editor.drawerProps.item?.locate)} title=" Workshop" {...editor.drawerProps} />}
            <div
                className="backdrop-blur-xl relative z-10 cursor-pointer py-3
            border-b border-b-border-main hover:bg-background-fourth transition"

            >
                <div className="mx-auto max-w-6xl px-6 w-full container flex justify-between items-center" onClick={() => setExpanded(!expanded)}>
                    <div className="flex">
                        <div className="mx-auto flex max-w-6xl mr-10 max-md:mr-4 items-center">
                            <div className="text-xs font-semibold">
                                👯 {t('workshop.banner')}
                            </div>
                        </div>

                        {/* Center: rotating workshop ticker */}
                        <div className="flex justify-start items-center text-xs gap-4 max-md:gap-2">
                            {workshopCatagsArr.map(ws => {
                                return (
                                    <div key={ws.name} className="flex items-center gap-1">
                                        <div className="max-md:hidden">{ws.name}</div>
                                        <DanceTypeCube type={ws.name} className="w-5 h-5 text-white font-bold flex justify-center items-center text-md"><>{ws.counts}</></DanceTypeCube>
                                    </div>
                                )
                            })}
                        </div>
                    </div>

                    {/* Right: controls */}
                    <ChevronDown className={`transition-transform ${expanded ? "rotate-180" : ""}`} />

                    {
                        expanded && (
                            <div className="
                            fixed top-[49px] left-0 w-full max-md:h-[calc(100dvh-49px)]
                             overflow-scroll border-b border-b-border-main duration-200 bg-background-main z-11">
                                <div className="mx-auto grid max-w-6xl container gap-2 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
                                    {total === 0 && <p className="text-sm text-gray-500 py-2">{t('workshop.empty')}</p>}
                                    {workshops.map((ws) => (
                                        <DropdownWorkshopCard
                                            key={ws.id}
                                            workshop={ws}
                                            onEdit={editor.canEdit ? () => {
                                                setExpanded(false);
                                                editor.openEdit(ws);
                                            } : undefined}
                                            onClick={(e) => {
                                                e.stopPropagation()
                                                setSelectedWorkshop(ws);
                                                openWorkshopModal();
                                                setExpanded(false);
                                            }}
                                        />
                                    ))}
                                    {editor.canEdit && (
                                        <div className="flex items-center">
                                            <AdminButton kind="add" onClick={() => {
                                                setExpanded(false);
                                                editor.openCreate();
                                            }}>新增 Workshop</AdminButton>
                                        </div>
                                    )}
                                </div>
                            </div>
                        )
                    }
                </div>
            </div >
        </>
    );
}

function DropdownWorkshopCard({
    workshop,
    onClick,
    onEdit,
}: {
    workshop: WorkshopContent;
    onClick: (e: any) => void;
    onEdit?: () => void;
}) {
    const { tx } = useLocalized()

    return (
        // 用 div 而不是 button：裡面還有編輯按鈕，button 不能包 button
        <div
            role="button"
            tabIndex={0}
            onClick={onClick}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick(e) }}
            className="cursor-pointer bg-background-main group flex w-full items-center gap-3 rounded-lg border border-border-main px-4 py-3 text-left transition-all hover:border-border hover:bg-background-third"
        >
            <div className="flex flex-1 flex-col gap-1">
                <span className=" text-sm font-medium text-text-main">
                    {tx(workshop.name)}
                </span>
                <span className="flex items-center gap-2 text-xs text-gray-500">
                    <DanceTypeBadge type={workshop.type} />
                    {workshop.date && <div>{workshop.date}{workshop.endDate && workshop.endDate !== workshop.date ? ` ~ ${workshop.endDate}` : ''}</div>}
                    {workshop.startAt && <div>{workshop.startAt} - {workshop.endAt}</div>}
                </span>
            </div>
            {onEdit && <AdminButton onClick={onEdit} />}
            <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
        </div>
    );
}
