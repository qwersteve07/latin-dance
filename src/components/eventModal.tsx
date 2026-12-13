import { ReactNode } from "react";
import { Calendar, CircleAlert, Clock, Copy, DollarSign, Edit, ExternalLink, MapPin, Music, Trash2, User } from "lucide-react";
import { Button } from "@mantine/core";
import { useTranslation } from "next-i18next";
import { getHost } from "@/utils/getHost";
import { getLocate, getLocateLink } from "@/utils/getLocate";
import DialogFrame, { DeleteButton, outlineButtonVars } from "@/components/dialog/DialogFrame";
import { useDay } from "@/use/use-day";
import DanceTypeBadge from "./danceTypeBadge";
import { DanceType } from "@/types/danceTypes";
import { useUser } from "@/use/use-user";

/** 詳情裡的一列：圖示、標籤、內容；沒有內容就不顯示 */
function InfoRow({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="grid grid-cols-[20px_64px_minmax(0,1fr)] items-start gap-x-3">
      <span className="flex h-6 items-center text-[var(--se-text-3)]" aria-hidden>{icon}</span>
      <span className="text-sm leading-6 text-[var(--se-text-3)]">{label}</span>
      <span className="text-[15px] leading-6 text-[var(--se-text)]">{children}</span>
    </div>
  );
}

const EventModal = ({
  opened,
  onClose,
  data,
  onOpenEditModal,
  onOpenDeleteModal,
}: {
  opened: boolean;
  onClose: () => void;
  data: any;
  onOpenEditModal?: (id: string, data?: any) => void;
  onOpenDeleteModal?: () => void;
}) => {
  const { t } = useTranslation("common");
  const { isSU, userRole, isLogin } = useUser();
  const dayjs = useDay();
  const canEdit = Boolean(onOpenEditModal && isLogin && (isSU(userRole) || userRole === data.host));

  const day = dayjs(data.eventDate || data.date);
  const weekdays = t("event_detail.weekdays", { returnObjects: true }) as string[];
  const dateText = day.isValid() ? `${day.format("YYYY-MM-DD")}${Array.isArray(weekdays) ? weekdays[day.day()] : ""}` : "";
  const timeText = [data.startAt, data.endAt].filter(Boolean).join(" – ");
  const venue = getLocate(data.locate || "", data.locateName);
  const host = getHost(data.host) || data.hostName || data.host;

  return (
    <DialogFrame
      opened={opened}
      onClose={onClose}
      size={600}
      fullScreenOnMobile={false}
      title={<span className={data.canceled ? "line-through decoration-2" : ""}>{data.title}</span>}
      footer={
        canEdit ? (
          <>
            <DeleteButton leftSection={<Trash2 size={16} />} onClick={onOpenDeleteModal}>
              {t("event_detail.delete")}
            </DeleteButton>
            <div className="ml-auto flex items-center gap-3">
              <Button
                variant="default"
                vars={outlineButtonVars()}
                size="md"
                leftSection={<Copy size={16} />}
                onClick={() => onOpenEditModal?.("", { ...data, date: null, eventDate: null })}
              >
                {t("event_detail.copy")}
              </Button>
              <Button size="md" color="var(--se-accent)" leftSection={<Edit size={16} />} onClick={() => onOpenEditModal?.(data.id as string)}>
                {t("event_detail.edit")}
              </Button>
            </div>
          </>
        ) : undefined
      }
    >
      {(data.canceled || data.types?.length > 0) && (
        <div className="flex flex-col gap-3">
          {data.canceled && (
            <div className="flex items-center gap-2 rounded-xl bg-[var(--se-accent-soft)] px-4 py-3 text-[15px] font-bold text-[var(--se-accent-strong)]">
              <CircleAlert className="h-5 w-5 shrink-0" aria-hidden />
              {t("event_detail.canceled")}
            </div>
          )}
          {data.types?.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {data.types.map((type: DanceType) => <DanceTypeBadge type={type} key={type} />)}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <InfoRow icon={<Calendar className="h-4 w-4" />} label={t("event_detail.date")}>{dateText}</InfoRow>
        <InfoRow icon={<Clock className="h-4 w-4" />} label={t("event_detail.time")}>{timeText}</InfoRow>
        <InfoRow icon={<User className="h-4 w-4" />} label={t("event_detail.host")}>{host}</InfoRow>
        <InfoRow icon={<MapPin className="h-4 w-4" />} label={t("event_detail.venue")}>
          {venue && (
            <a
              href={getLocateLink(data.locate || "", data.locateName)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[var(--se-text)] underline decoration-[var(--se-line-strong)] underline-offset-4 hover:text-[var(--se-accent)] hover:decoration-[var(--se-accent)]"
            >
              {venue}
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </a>
          )}
        </InfoRow>
        <InfoRow icon={<DollarSign className="h-4 w-4" />} label={t("event_detail.fee")}>{data.fee}</InfoRow>
        <InfoRow icon={<Music className="h-4 w-4" />} label={t("event_detail.rate")}>{data.rate}</InfoRow>
      </div>

      {(data.content || data.note || data.eventUrl) && (
        <div className="flex flex-col gap-3 border-t border-[var(--se-muted)] pt-6">
          <div className="text-[13px] font-bold tracking-wider text-[var(--se-text-3)]">{t("event_detail.about")}</div>
          {data.content && <p className="m-0 whitespace-pre-line text-[15px] leading-relaxed text-[var(--se-text-2)]">{data.content}</p>}
          {data.note && (
            <div className="rounded-xl bg-[var(--se-subtle)] px-4 py-3 text-sm leading-relaxed text-[var(--se-text-2)]">
              <span className="mr-2 font-bold text-[var(--se-text)]">{t("event_detail.note")}</span>
              {data.note}
            </div>
          )}
          {data.eventUrl && (
            <Button
              component="a"
              href={data.eventUrl}
              target="_blank"
              rel="noreferrer"
              variant="default"
              vars={outlineButtonVars()}
              size="md"
              rightSection={<ExternalLink size={16} />}
              className="self-start"
            >
              {t("event_detail.link")}
            </Button>
          )}
        </div>
      )}
    </DialogFrame>
  );
};

export default EventModal;
