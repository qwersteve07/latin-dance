import { useEffect, useState } from "react";
import { ActionIcon, Tooltip } from "@mantine/core";
import { Check, Share } from "lucide-react";
import { useTranslation } from "next-i18next";
import { actionIconVars } from "@/components/dialog/DialogFrame";
import { useAppStore } from "@/store/appStore";

/** 分享活動連結：叫出系統的分享選單；瀏覽器不支援時改成複製連結 */
export default function ShareEventButton({ id, title }: { id: string; title: string }) {
  const { t } = useTranslation("common");
  const currentCity = useAppStore(state => state.currentCity);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    // 不帶語言前綴，讓收到的人看到自己的語言；一律指向月曆，不沿用目前網址上的其他參數
    const url = `${window.location.origin}/calendar?${new URLSearchParams({ city: currentCity, event: id })}`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        // 使用者自己關掉分享選單，或選單已經開著
        if (e instanceof DOMException && (e.name === "AbortError" || e.name === "InvalidStateError")) return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      // 非 https 或部分 App 內建瀏覽器不能寫剪貼簿，讓使用者自己複製
      window.prompt(t("event_detail.copy_link"), url);
    }
  };

  return (
    <>
      <Tooltip label={t("event_detail.link_copied")} opened={copied} position="bottom" withArrow>
        <ActionIcon
          aria-label={t("event_detail.share")}
          size="xl"
          variant="default"
          vars={actionIconVars({ bg: "var(--se-surface)", border: "1px solid var(--se-line)" })}
          onClick={share}
        >
          {copied ? <Check className="h-[18px] w-[18px]" aria-hidden /> : <Share className="h-[18px] w-[18px]" aria-hidden />}
        </ActionIcon>
      </Tooltip>
      <span role="status" className="sr-only">{copied ? t("event_detail.link_copied") : ""}</span>
    </>
  );
}
