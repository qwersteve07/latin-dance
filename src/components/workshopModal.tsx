import { WorkshopContent } from "@/types/content";
import dayjs from "dayjs";
import { Calendar, Clock, ExternalLink, MapPin, Sparkles } from "lucide-react";
import { Button } from "@mantine/core";
import { useTranslation } from "next-i18next";
import DanceTypeBadge from "./danceTypeBadge";
import { ClassLevelBadge } from "./classLevelBadge";
import { getLocate, getLocateLink } from "@/utils/getLocate";
import { useLocalized } from "@/use/use-localized";
import DialogFrame, { InfoRow, SectionTitle, outlineButtonVars } from "@/components/dialog/DialogFrame";

/** Workshop 詳情：版面同活動詳情（DialogFrame + 資訊列），底部是費用與報名 */
const WorkshopModal = ({
  data,
  opened,
  onClose,
}: {
  data: WorkshopContent | null;
  opened: boolean;
  onClose: () => void;
}) => {
  const { t } = useTranslation("common");
  const { tx } = useLocalized();

  if (!data) return null;

  const details = tx(data.details);
  const price = tx(data.price);
  const venue = data.locate ? getLocate(data.locate) : "";
  const dateText = [data.date, data.endDate && data.endDate !== data.date ? data.endDate : ""]
    .filter(Boolean)
    .map((d) => dayjs(d).format("YYYY-MM-DD"))
    .join(" ~ ");
  const timeText = [data.startAt, data.endAt].filter(Boolean).join(" – ");

  return (
    <DialogFrame
      opened={opened}
      onClose={onClose}
      size={600}
      fullScreenOnMobile={false}
      title={tx(data.name)}
      footer={
        <>
          {price ? (
            <div className="flex flex-col">
              <span className="text-xs text-[var(--se-text-3)]">{t("workshop.price")}</span>
              <span className="text-lg font-bold text-[var(--se-text)]">{price}</span>
            </div>
          ) : <span />}
          {data.url ? (
            <Button
              component="a"
              href={data.url}
              target="_blank"
              rel="noopener noreferrer"
              size="md"
              color="var(--se-accent)"
              leftSection={<Sparkles size={16} />}
              rightSection={<ExternalLink size={14} />}
            >
              {t("workshop.register")}
            </Button>
          ) : (
            <Button size="md" disabled variant="default" vars={outlineButtonVars("var(--se-text-3)")}>{t("workshop.preparing")}</Button>
          )}
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        <DanceTypeBadge type={data.type} />
        <ClassLevelBadge level={data.level} />
      </div>

      <div className="flex flex-col gap-3">
        <InfoRow icon={<Calendar className="h-4 w-4" />} label={t("event_detail.date")}>{dateText}</InfoRow>
        <InfoRow icon={<Clock className="h-4 w-4" />} label={t("event_detail.time")}>{timeText}</InfoRow>
        <InfoRow icon={<MapPin className="h-4 w-4" />} label={t("event_detail.venue")}>
          {venue && (
            <a
              href={getLocateLink(data.locate || "")}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-bold text-[var(--se-text)] underline decoration-[var(--se-line-strong)] underline-offset-4 hover:text-[var(--se-accent)] hover:decoration-[var(--se-accent)]"
            >
              {venue}
              <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </a>
          )}
        </InfoRow>
      </div>

      {details && (
        <div className="flex flex-col gap-3 border-t border-[var(--se-muted)] pt-6">
          <SectionTitle>{t("workshop.details")}</SectionTitle>
          <p className="m-0 whitespace-pre-line text-[15px] leading-relaxed text-[var(--se-text-2)]">{details}</p>
        </div>
      )}
    </DialogFrame>
  );
};

export default WorkshopModal;
