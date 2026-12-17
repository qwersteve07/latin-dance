import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import { EventWithEventDate } from "@/types/event";
import { fetcher } from "@/utils/fetcher";

/** 網址開啟活動失敗的原因：活動不存在（已刪除）或讀取失敗 */
export type EventDialogError = "not_found" | "failed";

/**
 * 活動詳情視窗，與網址的 ?event=<活動 id> 同步：
 * 打開時把 id 寫進網址、關閉時移除；帶著 id 進站（別人分享的連結）會直接打開該活動。
 * 用 id 向 API 查單筆，所以活動不在目前月份或地區也打得開。
 */
export function useEventDialog() {
  const router = useRouter();
  const [opened, setOpened] = useState(false);
  const [event, setEvent] = useState<Partial<EventWithEventDate>>({});
  const [error, setError] = useState<EventDialogError>();
  // 目前視窗顯示的活動 id，用來分辨網址變動是自己寫的還是外部來的
  const shownId = useRef<string | null>(null);

  const urlId = typeof router.query.event === "string" ? router.query.event : "";

  useEffect(() => {
    if (!router.isReady || urlId === (shownId.current ?? "")) return;

    if (!urlId) {
      shownId.current = null;
      setOpened(false);
      return;
    }

    let ignore = false;
    const show = (result: Partial<EventWithEventDate>, failure?: EventDialogError) => {
      if (ignore) return;
      shownId.current = urlId;
      setEvent(result);
      setError(failure);
      setOpened(true);
    };

    fetcher(`/social-dance/events/${encodeURIComponent(urlId)}`, {})
      .then((res: any) => {
        if (res?.result) show(res.result);
        else show({}, res?.error === "event not found" ? "not_found" : "failed");
      })
      .catch(() => show({}, "failed"));

    return () => {
      ignore = true;
    };
  }, [router.isReady, urlId]);

  function replaceUrl(id?: string) {
    const query = { ...router.query };
    delete query.event;
    if (id) query.event = id;
    router.replace({ pathname: router.pathname, query }, undefined, { shallow: true, scroll: false });
  }

  function open(data: Partial<EventWithEventDate>) {
    shownId.current = data.id ?? null;
    setEvent(data);
    setError(undefined);
    setOpened(true);
    replaceUrl(data.id);
  }

  function close() {
    if (!opened) return;
    shownId.current = null;
    setOpened(false);
    replaceUrl();
  }

  return { opened, event, error, open, close };
}
