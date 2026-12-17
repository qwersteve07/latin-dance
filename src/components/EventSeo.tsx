import { NextSeo } from "next-seo";
import { useTranslation } from "next-i18next";

/** 分享預覽用的活動資訊，由 getEventMeta（src/server/event-meta.ts）在伺服器端產生 */
export type EventMeta = {
  id: string;
  title: string;
  canceled: boolean;
  /** YYYY-MM-DD（台北時間） */
  date: string;
  weekday: number;
  time: string;
  venue: string;
  host: string;
  origin: string;
  url: string;
};

export default function EventSeo({ meta }: { meta: EventMeta }) {
  const { t } = useTranslation("common");
  const weekdays = t("event_detail.weekdays", { returnObjects: true }) as string[];

  const title = meta.canceled ? `${t("event_detail.canceled_prefix")}${meta.title}` : meta.title;
  const when = `${meta.date}${weekdays[meta.weekday] ?? ""} ${meta.time}`.trim();
  const description = [when, meta.venue, meta.host].filter(Boolean).join("｜");

  return (
    <NextSeo
      title={`${title} | ${t("title")}`}
      description={description}
      canonical={meta.url}
      openGraph={{
        type: "website",
        url: meta.url,
        siteName: t("title"),
        title,
        description,
        images: [{ url: `${meta.origin}/og.png`, width: 1200, height: 630, type: "image/png" }],
      }}
      twitter={{ cardType: "summary_large_image" }}
    />
  );
}
