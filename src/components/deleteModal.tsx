import { useState } from "react";
import DialogFrame, { CancelButton, DeleteButton } from "@/components/dialog/DialogFrame";
import { useDay } from "@/use/use-day";
import { Event } from "@/types/event";

/** 刪除活動的確認視窗：疊在活動詳情上，列出要刪的活動讓人確認 */
const DeleteEventModal = ({ opened, onClose, onDelete, event }: {
    opened: boolean;
    onClose: () => void;
    onDelete: () => Promise<void> | void;
    event?: Partial<Event> & { eventDate?: string };
}) => {
    const dayjs = useDay();
    const [deleting, setDeleting] = useState(false);
    const date = event?.eventDate || event?.date;

    const handleDelete = async () => {
        setDeleting(true);
        try {
            await onDelete();
        } finally {
            setDeleting(false);
        }
    };

    return (
        <DialogFrame
            opened={opened}
            onClose={onClose}
            title="刪除活動"
            size={480}
            zIndex={1000}
            fullScreenOnMobile={false}
            footer={
                <div className="ml-auto flex gap-3">
                    <CancelButton onClick={onClose} />
                    <DeleteButton confirming loading={deleting} onClick={handleDelete}>刪除</DeleteButton>
                </div>
            }
        >
            <div className="flex flex-col gap-3">
                <p className="m-0 text-[15px] text-[var(--se-text-2)]">確定要刪除這個活動嗎？刪除後無法復原。</p>
                {event?.title && (
                    <div className="flex flex-col gap-1 rounded-xl border border-[var(--se-line)] bg-[var(--se-subtle)] px-4 py-3">
                        <span className="text-base font-bold text-[var(--se-text)]">{event.title}</span>
                        {date && (
                            <span className="text-sm text-[var(--se-text-3)]">
                                {dayjs(date).format("YYYY-MM-DD")}
                                {event.startAt && ` ${event.startAt}${event.endAt ? ` – ${event.endAt}` : ""}`}
                            </span>
                        )}
                    </div>
                )}
            </div>
        </DialogFrame>
    );
};

export default DeleteEventModal;
