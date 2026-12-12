import { Checkbox, Modal, Textarea, TextInput } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useMediaQuery } from "@mantine/hooks";
import { useEffect, useMemo, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { refreshEventLists } from "@/utils/refreshEvents";
import { fetcher } from "@/utils/fetcher";
import { danceTypes } from "@/const/dance";
import { areaList, citiesList, southTaiwanCities } from "@/const/cities";
import { commonOrganizers } from "@/const/common-organizers";
import { useAppState } from "@/store/appState";
import { useAppStore } from "@/store/appStore";
import { findLocate, getLocate, getLocateCity } from "@/utils/getLocate";
import { contentsKey, useContents } from "@/use/use-contents";
import { EventTemplateContent } from "@/types/content";
import { getHost } from "@/utils/getHost";
import { useDay } from "@/use/use-day";
import { useUser } from "@/use/use-user";
import { Event } from "@/types/event";
import OptionPicker, { PickerOption } from "./OptionPicker";
import EditableField from "./EditableField";
import { EndTimePicker, StartTimePicker, durationMinutes, formatEnd } from "./TimePicker";
import { chipClass, segClass } from "./styles";

const DANCE_ORDER = ["salsa on 1", "salsa on 2", "cuban salsa", "bachata", "zouk", "lambada", "kizomba", "hustle"];
const danceLabel = (t: string) => t.split(" ").map((w) => (w === "on" ? w : w[0].toUpperCase() + w.slice(1))).join(" ");

type Step = "choose" | "template" | "form";
type FieldKey = "host" | "venue" | "time" | "types";
// 存成模板的欄位（日期、本次取消不存）
const TEMPLATE_FIELDS = ["title", "host", "locate", "startAt", "endAt", "rate", "types", "fee", "content", "note", "eventUrl"] as const;

const emptyValues = {
  date: null as Date | null,
  title: "",
  host: "",
  locate: "",
  startAt: "",
  endAt: "",
  rate: "",
  types: [] as string[],
  fee: "",
  canceled: false,
  content: "",
  note: "",
  eventUrl: "",
};

function DoneButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="h-10 self-end rounded-lg bg-[var(--se-accent)] px-5 text-sm font-medium text-white disabled:opacity-40">
      完成
    </button>
  );
}

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <span className="text-[15px] font-medium text-[var(--se-text)]">
      {children} {required && <span className="text-[var(--se-accent)]">*</span>}
    </span>
  );
}

// 頁面上的地區 → 場地實際所在的城市（南台灣包含三個）
const areasOf = (city: string) => (city === "south-taiwan" ? southTaiwanCities : [city]);
const areaName = (id: string) => areaList.find((a) => a.id === id)?.name || id;

export default function EventDialog({ opened, onClose, id, defaultData }: { opened: boolean; onClose: () => void; id: string; defaultData: any }) {
  const isMobile = useMediaQuery("(max-width: 640px)");
  const dayjs = useDay();
  const appState = useAppState();
  const currentCity = useAppStore((s) => s.currentCity) || "taipei";
  const areas = useMemo(() => areasOf(currentCity), [currentCity]);
  const cityName = citiesList.find((c) => c.id === currentCity)?.name || areaName(currentCity);
  const cityEyebrow = areas.length > 1 ? `${cityName} · ${areas.map(areaName).join(" ")}` : cityName;
  const { userRole, isSU } = useUser();
  const { mutate } = useSWRConfig();
  const { data } = useSWR(opened && id ? `/social-dance/events/${id}` : null, fetcher);

  const [step, setStep] = useState<Step>("choose");
  const [templateQuery, setTemplateQuery] = useState("");
  const [pickedTemplate, setPickedTemplate] = useState<string | null>(null);
  const [appliedTemplate, setAppliedTemplate] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [openField, setOpenField] = useState<FieldKey | null>(null);
  // 舊活動的地點是自填地址（不在場地清單），編輯時提示重新選
  const [unlistedLocate, setUnlistedLocate] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [templateMessage, setTemplateMessage] = useState("");
  const [templateSaving, setTemplateSaving] = useState(false);
  const { items: allTemplates } = useContents("event-templates");
  const isCopy = !id && Boolean(defaultData?.title);
  const toggleField = (k: FieldKey) => setOpenField((cur) => (cur === k ? null : k));

  const form = useForm({
    mode: "controlled",
    initialValues: emptyValues,
    validate: {
      date: (v) => (v ? null : "請選日期"),
      title: (v) => (v.trim() ? null : "請填活動名稱"),
      locate: (v) => (findLocate(v) ? null : "請從場地清單選擇活動地點"),
      startAt: (v) => (v ? null : "請選開始時間"),
      endAt: (v) => (v ? null : "請選結束時間"),
      types: (v) => (v.length ? null : "至少選一個舞種"),
    },
  });
  const values = form.getValues();

  const su = isSU(userRole);
  const organizers = useMemo(
    () => (su ? appState.organizers : appState.organizers.filter((o) => o.id === userRole)),
    [su, appState.organizers, userRole],
  );

  const templates = useMemo(
    () => allTemplates.filter((t) => areas.includes(getLocateCity(t.locate, t.city)) && (su || t.host === userRole)),
    // appState.locations：場地載入後重新判斷模板所在城市
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [allTemplates, areas, su, userRole, appState.locations],
  );
  const canManageTemplate = (t: EventTemplateContent) => su || t.host === userRole;

  const resetToBlank = (keepDate: boolean) => {
    const date = keepDate ? form.getValues().date : null;
    form.setValues({ ...emptyValues, date, host: su ? "" : userRole });
    setAppliedTemplate(null);
    setSubmitted(false);
    setOpenField(null);
    setUnlistedLocate("");
    setSubmitError("");
    setTemplateMessage("");
  };

  useEffect(() => {
    if (!opened) {
      form.reset();
      setStep("choose");
      setTemplateQuery("");
      setPickedTemplate(null);
      setAppliedTemplate(null);
      setSubmitted(false);
      setOpenField(null);
      setUnlistedLocate("");
      setSubmitError("");
      setTemplateMessage("");
      return;
    }
    if (id) {
      setStep("form");
      mutate(`/social-dance/events/${id}`);
    } else if (isCopy) {
      const d = defaultData;
      setUnlistedLocate(d.locate && !findLocate(d.locate) ? getLocate(d.locate, d.locateName) : "");
      form.setValues({
        ...emptyValues,
        date: null,
        title: d.title || "",
        host: d.host || (su ? "" : userRole),
        locate: findLocate(d.locate || "") ? d.locate : "",
        startAt: d.startAt || "",
        endAt: d.endAt || "",
        rate: d.rate || "",
        types: d.types || [],
        fee: d.fee || "",
        content: d.content || "",
        note: d.note || "",
        eventUrl: d.eventUrl || "",
      });
      setStep("form");
    } else {
      form.setValues({
        ...emptyValues,
        date: defaultData?.date ? dayjs(defaultData.date).toDate() : null,
        host: su ? "" : userRole,
      });
      setStep("choose");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, id, defaultData]);

  useEffect(() => {
    if (!opened || !id || !data?.result) return;
    const r = data.result;
    const venue = findLocate(r.locate);
    setUnlistedLocate(venue ? "" : getLocate(r.locate, r.locateName));
    form.setValues({
      ...emptyValues,
      ...Object.fromEntries(Object.keys(emptyValues).map((k) => [k, r[k] ?? (emptyValues as any)[k]])),
      date: dayjs(r.date).toDate(),
      locate: venue ? venue.id : "",
      canceled: Boolean(r.canceled),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, opened, id]);

  const applyTemplate = (key: string) => {
    const t = templates.find((x) => x.id === key);
    if (!t) return;
    form.setValues({
      ...emptyValues,
      date: form.getValues().date,
      title: t.title,
      host: t.host,
      locate: findLocate(t.locate) ? t.locate : "",
      startAt: t.startAt,
      endAt: t.endAt,
      rate: t.rate || "",
      types: t.types || [],
      fee: t.fee || "",
      content: t.content || "",
      note: t.note || "",
      eventUrl: t.eventUrl || "",
    });
    setUnlistedLocate("");
    setTemplateMessage("");
    setAppliedTemplate(t.title);
    setStep("form");
  };

  async function templateRequest(url: string, options: RequestInit) {
    const result = await fetcher(url, options);
    if (result?.error) throw new Error(result.error);
    await mutate(contentsKey("event-templates"));
    return result;
  }

  // 把目前表單存成模板；同一個主辦單位已有同名模板時，詢問是否覆蓋
  const handleSaveTemplate = async () => {
    setTemplateMessage("");
    const v = form.getValues();
    const venue = findLocate(v.locate);
    if (!v.title.trim() || !venue) {
      setTemplateMessage("存為模板需要先填活動名稱並選擇場地");
      return;
    }
    const template: Record<string, unknown> = { city: venue.city };
    TEMPLATE_FIELDS.forEach((k) => { template[k] = v[k]; });
    template.title = v.title.trim();
    template.host = v.host || (su ? "" : userRole);
    const existing = allTemplates.find((t) => t.host === template.host && t.title.trim() === template.title);
    if (existing && !window.confirm(`已經有模板「${template.title}」，要用目前的內容覆蓋嗎？`)) return;
    setTemplateSaving(true);
    try {
      if (existing) {
        await templateRequest(`${contentsKey("event-templates")}/${encodeURIComponent(existing.id)}`, {
          method: "PUT",
          body: JSON.stringify({ ...existing, ...template }),
        });
      } else {
        await templateRequest(contentsKey("event-templates"), { method: "POST", body: JSON.stringify(template) });
      }
      setTemplateMessage(`已存為模板「${template.title}」`);
    } catch (e) {
      setTemplateMessage(e instanceof Error ? e.message : "模板儲存失敗");
    } finally {
      setTemplateSaving(false);
    }
  };

  const handleDeleteTemplate = async (t: EventTemplateContent) => {
    if (!window.confirm(`確定刪除模板「${t.title}」？`)) return;
    try {
      await templateRequest(`${contentsKey("event-templates")}/${encodeURIComponent(t.id)}`, { method: "DELETE" });
      if (pickedTemplate === t.id) setPickedTemplate(null);
    } catch (e) {
      window.alert(e instanceof Error ? e.message : "模板刪除失敗");
    }
  };

  const hostOptions: PickerOption[] = organizers.map((o) => ({ value: o.id, label: o.name, region: o.city }));
  const venueOptions: PickerOption[] = appState.locations
    .filter((l) => areas.includes(l.city) || l.id === values.locate)
    .map((l) => ({ value: l.id, label: l.name, region: l.city }));
  const venueCommon = areas.map((c) => ({ region: c, values: appState.locations.filter((l) => l.city === c && l.common).map((l) => l.id) }));
  const venue = findLocate(values.locate);
  const hostCommon = su
    ? areas.map((c) => ({ region: c, values: commonOrganizers[c] || [] }))
    : organizers.map((o) => ({ region: o.city, values: [o.id] }));

  const missing = [
    !values.date, !values.title.trim(), !venue, !values.startAt, !values.endAt, values.types.length === 0,
  ].filter(Boolean).length;

  const handleSubmit = async (v: typeof values) => {
    const venue = findLocate(v.locate);
    if (!venue) return;
    setLoading(true);
    setSubmitError("");
    const body: Event = {
      date: dayjs(v.date).format("YYYY-MM-DDT00:00:00"),
      title: v.title.trim(),
      host: v.host,
      hostName: getHost(v.host),
      locate: venue.id,
      locateName: venue.name,
      area: venue.city,
      startAt: v.startAt,
      endAt: v.endAt,
      rate: v.rate,
      types: v.types,
      fee: v.fee,
      canceled: v.canceled,
      content: v.content,
      note: v.note,
      eventUrl: v.eventUrl,
    };
    try {
      const result = await fetcher(id ? `/social-dance/events/${id}` : `/social-dance/events`, {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(body),
      });
      if (result?.error) throw new Error(result.error);
      refreshEventLists();
      onClose();
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : "儲存失敗");
    } finally {
      setLoading(false);
    }
  };

  const err = (k: keyof typeof values) => (submitted ? (form.errors[k] as string | undefined) : undefined);
  const duration = durationMinutes(values.startAt, values.endAt);
  const hostSummary = values.host ? getHost(values.host) || values.host : "";
  const venueSummary = venue ? `${venue.name}（${areaName(venue.city)}）` : unlistedLocate ? `原本的地點「${unlistedLocate}」不在場地清單，請重新選擇` : "";
  const timeSummary = values.startAt && values.endAt && duration !== null
    ? `${values.startAt} – ${formatEnd(values.startAt, values.endAt)}・${duration / 60} 小時`
    : values.startAt ? `${values.startAt} 開始，還沒選結束時間` : "";
  const typesSummary = DANCE_ORDER.filter((t) => values.types.includes(t)).map(danceLabel).join("、");
  const q = templateQuery.trim().toLowerCase();
  const shownTemplates = templates.filter((t) =>
    !q || `${t.title} ${getHost(t.host) || t.host} ${getLocate(t.locate)}`.toLowerCase().includes(q),
  );
  const pickedKey = pickedTemplate && shownTemplates.some((t) => t.id === pickedTemplate) ? pickedTemplate : shownTemplates[0]?.id;

  const header = (title: string, sub?: string, back?: () => void) => (
    <div className="flex flex-col gap-1.5">
      {back && (
        <button type="button" onClick={back} className="flex items-center gap-1 self-start text-sm text-[var(--se-accent)]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>回上一步
        </button>
      )}
      <h2 className="m-0 text-[26px] font-bold">{title}</h2>
      {sub && <div className="text-[15px] text-[var(--se-text-3)]">{sub}</div>}
    </div>
  );

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      fullScreen={isMobile}
      size={step === "choose" ? 640 : 760}
      radius={20}
      padding={0}
      withCloseButton={false}
      classNames={{ content: "event-dialog" }}
      overlayProps={{ backgroundOpacity: 0.55 }}
    >
      <div className="relative text-[var(--se-text)]">
        <div className="sticky top-0 z-40 h-0">
          <button type="button" aria-label="關閉" onClick={onClose} className="absolute right-6 top-6 max-sm:right-4 max-sm:top-4 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--se-line)] bg-[var(--se-surface)]">
            <svg className="text-[var(--se-text-2)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        {step === "choose" && (
          <div className="flex flex-col gap-6 p-8 max-sm:p-5">
            <div className="flex flex-col gap-1.5 pr-14">
              <div className="text-[13px] font-medium tracking-wide text-[var(--se-accent)]">{cityEyebrow}</div>
              {header("新增舞會", "要從既有的範本開始，還是填一個全新的？")}
            </div>
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <button type="button" onClick={() => setStep("template")} disabled={templates.length === 0} className="group flex flex-col gap-3 rounded-2xl border-2 border-[var(--se-line)] bg-[var(--se-surface)] p-6 text-left transition-colors hover:border-[var(--se-accent)] hover:bg-[var(--se-accent-soft)] focus-visible:border-[var(--se-accent)] focus-visible:bg-[var(--se-accent-soft)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-[var(--se-line)] disabled:hover:bg-[var(--se-surface)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--se-muted)] text-[var(--se-text)] transition-colors group-hover:bg-[var(--se-accent)] group-hover:text-white group-focus-visible:bg-[var(--se-accent)] group-focus-visible:text-white">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="3" width="13" height="16" rx="2" /><path d="M8 7h5M8 11h5" /><path d="M20 8v11a2 2 0 0 1-2 2H9" /></svg>
                </span>
                <span className="text-[19px] font-bold">從範本匯入</span>
                <span className="text-sm leading-relaxed text-[var(--se-text-3)]">固定的舞會選一下就好，名稱、主辦、場地、時間會先幫你帶好，之後都還能改。</span>
                <span className="text-[13px] font-medium text-[var(--se-text-2)] transition-colors group-hover:text-[var(--se-accent)] group-focus-visible:text-[var(--se-accent)]">{templates.length ? `${templates.length} 個範本 →` : "還沒有你的範本"}</span>
              </button>
              <button type="button" onClick={() => { resetToBlank(true); setStep("form"); }} className="group flex flex-col gap-3 rounded-2xl border-2 border-[var(--se-line)] bg-[var(--se-surface)] p-6 text-left transition-colors hover:border-[var(--se-accent)] hover:bg-[var(--se-accent-soft)] focus-visible:border-[var(--se-accent)] focus-visible:bg-[var(--se-accent-soft)] focus-visible:outline-none">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--se-muted)] text-[var(--se-text)] transition-colors group-hover:bg-[var(--se-accent)] group-hover:text-white group-focus-visible:bg-[var(--se-accent)] group-focus-visible:text-white">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                </span>
                <span className="text-[19px] font-bold">全新舞會</span>
                <span className="text-sm leading-relaxed text-[var(--se-text-3)]">特別場、新場地、第一次辦的活動，從空白表單開始填。</span>
                <span className="text-[13px] font-medium text-[var(--se-text-2)] transition-colors group-hover:text-[var(--se-accent)] group-focus-visible:text-[var(--se-accent)]">空白表單 →</span>
              </button>
            </div>
            <div className="border-t border-[var(--se-muted)] pt-4 text-[13px] text-[var(--se-text-3)]">選錯了也沒關係，進到表單後上方可以隨時切換「範本 / 全新」。</div>
          </div>
        )}

        {step === "template" && (
          <div className="flex h-[90dvh] flex-col max-sm:h-[100dvh]">
            <div className="flex shrink-0 items-center gap-4 rounded-t-[20px] border-b border-[var(--se-muted)] bg-[var(--se-surface)] px-8 py-6 pr-20 max-sm:flex-wrap max-sm:rounded-none max-sm:px-5">
              <h2 className="m-0 text-2xl font-bold">新增舞會</h2>
              <div className="flex gap-1 rounded-[10px] bg-[var(--se-muted)] p-1">
                <button type="button" className={segClass(true)}>從範本</button>
                <button type="button" className={segClass(false)} onClick={() => { resetToBlank(true); setStep("form"); }}>全新</button>
              </div>
            </div>
            <div className="flex flex-col gap-2 px-8 pb-4 pt-6 max-sm:px-5">
              <p className="m-0 text-[15px] text-[var(--se-text-3)]">選一個範本，套用後還可以修改任何欄位。</p>
              <TextInput
                value={templateQuery}
                onChange={(e) => setTemplateQuery(e.currentTarget.value)}
                placeholder="搜尋範本名稱、主辦或場地"
                aria-label="搜尋範本"
                size="lg"
                radius={10}
                leftSection={<svg className="text-[var(--se-text-3)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>}
              />
              <div className="text-[13px] text-[var(--se-text-3)]">{q ? `找到 ${shownTemplates.length} 個範本` : `${cityName} · ${templates.length} 個範本`}</div>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto border-t border-[var(--se-muted-2)] bg-[var(--se-subtle)] px-8 py-4 max-sm:px-5">
              {shownTemplates.length === 0 && (
                <div className="rounded-2xl border border-dashed border-[var(--se-line-strong)] p-8 text-center text-[15px] text-[var(--se-text-3)]">
                  找不到符合的範本，<button type="button" className="text-[var(--se-accent)] underline" onClick={() => { resetToBlank(true); setStep("form"); }}>改填全新的</button>
                </div>
              )}
              {shownTemplates.map((t) => {
                const key = t.id;
                const on = key === pickedKey;
                return (
                  <div key={key} className="relative">
                  <button type="button" onClick={() => setPickedTemplate(key)} onDoubleClick={() => applyTemplate(key)} className={`flex w-full gap-4 rounded-2xl px-5 py-4 text-left ${canManageTemplate(t) ? "pr-14" : ""} ${on ? "border-2 border-[var(--se-accent)] bg-[var(--se-accent-soft)]" : "border-2 border-[var(--se-muted-2)] bg-[var(--se-surface)]"}`}>
                    <span className={`mt-1 h-[22px] w-[22px] shrink-0 rounded-full bg-[var(--se-surface)] ${on ? "border-[7px] border-[var(--se-accent)]" : "border-2 border-[var(--se-line-dashed)]"}`} />
                    <span className="flex flex-1 flex-col gap-2.5">
                      <span className="text-lg font-bold">{t.title}</span>
                      <span className="grid grid-cols-3 gap-3 text-sm text-[var(--se-text-2)] max-sm:grid-cols-1 max-sm:gap-1">
                        <span className="flex flex-col gap-0.5"><span className="text-xs text-[var(--se-text-3)]">主辦</span>{getHost(t.host) || t.host}</span>
                        <span className="flex flex-col gap-0.5"><span className="text-xs text-[var(--se-text-3)]">場地</span>{getLocate(t.locate)}</span>
                        <span className="flex flex-col gap-0.5"><span className="text-xs text-[var(--se-text-3)]">時間</span>{t.startAt} – {formatEnd(t.startAt, t.endAt)}</span>
                      </span>
                    </span>
                  </button>
                  {canManageTemplate(t) && (
                    <button type="button" aria-label={`刪除模板 ${t.title}`} title="刪除模板" onClick={() => handleDeleteTemplate(t)} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--se-text-3)] outline-none hover:bg-[var(--se-muted)] hover:text-[var(--se-accent)] focus-visible:ring-2 focus-visible:ring-[var(--se-ring)]">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                    </button>
                  )}
                  </div>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[var(--se-muted-2)] px-8 py-4 max-sm:px-5">
              <button type="button" className="text-sm text-[var(--se-text-2)] underline" onClick={() => { resetToBlank(true); setStep("form"); }}>不用範本，改填全新的</button>
              <button type="button" disabled={!pickedKey} onClick={() => pickedKey && applyTemplate(pickedKey)} className="h-12 rounded-xl bg-[var(--se-accent)] px-6 text-base font-medium text-white disabled:opacity-50">
                套用範本
              </button>
            </div>
          </div>
        )}

        {step === "form" && (
          <form onSubmit={(e) => { setSubmitted(true); form.onSubmit(handleSubmit)(e); }} className="flex flex-col">
            <div className="sticky top-0 z-30 flex items-center gap-4 rounded-t-[20px] border-b border-[var(--se-muted)] bg-[var(--se-surface)] px-8 py-6 pr-20 max-sm:flex-wrap max-sm:rounded-none max-sm:px-5">
              <h2 className="m-0 text-2xl font-bold">{id ? "編輯舞會" : "新增舞會"}</h2>
              {isCopy && <span className="text-sm text-[var(--se-text-3)]">已帶入原活動的內容，記得改日期</span>}
              {!id && !isCopy && (
                <div className="flex gap-1 rounded-[10px] bg-[var(--se-muted)] p-1">
                  <button type="button" className={segClass(Boolean(appliedTemplate))} onClick={() => setStep("template")}>從範本</button>
                  <button type="button" className={segClass(!appliedTemplate)} onClick={() => resetToBlank(true)}>全新</button>
                </div>
              )}
            </div>

            {appliedTemplate && (
              <div className="mx-8 mt-5 flex items-center justify-between gap-3 rounded-xl bg-[var(--se-accent-soft)] px-4 py-3 text-sm max-sm:mx-5">
                <span>已套用範本 <b>{appliedTemplate}</b>，下面的欄位都可以再改。</span>
                <button type="button" className="shrink-0 font-medium text-[var(--se-accent)]" onClick={() => resetToBlank(true)}>清空重填</button>
              </div>
            )}

            <div className="flex flex-col gap-7 px-8 py-6 max-sm:px-5">
              <label className="flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-[10px] border border-[var(--se-line)] px-3.5">
                <Checkbox color="red" {...form.getInputProps("canceled", { type: "checkbox" })} />
                <span className="font-medium">本次取消</span>
                <span className="text-[13px] text-[var(--se-text-3)]">勾選後日曆上會標示這場取消</span>
              </label>
              <div className="grid grid-cols-[260px_minmax(0,1fr)] gap-4 max-sm:grid-cols-1">
                <DatePickerInput popoverProps={{ classNames: { dropdown: "event-dialog-pop" } }} label={<Label required>日期</Label>} valueFormat="YYYY/MM/DD" placeholder="選擇日期" size="lg" radius={10} {...form.getInputProps("date")} error={err("date")} />
                <TextInput label={<Label required>活動名稱</Label>} placeholder="例如 Social Night Fever" size="lg" radius={10} {...form.getInputProps("title")} error={err("title")} />
              </div>

              <div className="flex flex-col gap-3">
                <EditableField label="主辦單位" optional summary={hostSummary} complete={Boolean(values.host)} open={openField === "host"} onToggle={() => toggleField("host")} error={err("host")}>
                  <OptionPicker
                    options={hostOptions}
                    common={hostCommon}
                    value={values.host}
                    onChange={(v) => { form.setFieldValue("host", v); setOpenField(null); }}
                    placeholder="搜尋或選擇其他主辦單位"
                    noun="主辦單位"
                    defaultRegion={areas[0]}
                  />
                </EditableField>

                <EditableField label="活動地點" summary={venueSummary} complete={Boolean(venue)} open={openField === "venue"} onToggle={() => toggleField("venue")} error={err("locate")}>
                  <OptionPicker
                    options={venueOptions}
                    common={venueCommon}
                    value={values.locate}
                    onChange={(v) => { form.setFieldValue("locate", v); setUnlistedLocate(""); setOpenField(null); }}
                    placeholder={`搜尋${cityName}的場地`}
                    noun="場地"
                    defaultRegion={areas[0]}
                    regions={areas}
                  />
                  <div className="text-[13px] text-[var(--se-text-3)]">只列出{cityName}的場地，要選其他地區請先切換右上角的地區；清單裡沒有的場地請到「場地管理」新增。</div>
                </EditableField>

                <EditableField label="時間" summary={timeSummary} complete={Boolean(values.startAt && values.endAt)} open={openField === "time"} onToggle={() => toggleField("time")} error={err("startAt") || err("endAt")}>
                  <div className="grid grid-cols-[48px_minmax(0,1fr)] items-start gap-3 max-sm:grid-cols-1">
                    <div className="flex h-11 items-center text-sm font-bold text-[var(--se-text-2)]">開始</div>
                    <StartTimePicker value={values.startAt} onChange={(v) => form.setFieldValue("startAt", v)} />
                    <div className="flex h-11 items-center text-sm font-bold text-[var(--se-text-2)]">結束</div>
                    <EndTimePicker startAt={values.startAt} value={values.endAt} onChange={(v) => form.setFieldValue("endAt", v)} />
                  </div>
                  <DoneButton onClick={() => setOpenField(null)} disabled={!values.startAt || !values.endAt} />
                </EditableField>

                <EditableField label="舞種" summary={typesSummary} complete={values.types.length > 0} open={openField === "types"} onToggle={() => toggleField("types")} error={err("types")}>
                  <div className="flex flex-wrap gap-2">
                    {DANCE_ORDER.filter((t) => (danceTypes as string[]).includes(t)).map((t) => {
                      const on = values.types.includes(t);
                      return (
                        <button type="button" key={t} aria-pressed={on} className={chipClass(on)} onClick={() => form.setFieldValue("types", on ? values.types.filter((x) => x !== t) : [...values.types, t])}>
                          {danceLabel(t)}
                        </button>
                      );
                    })}
                  </div>
                  <DoneButton onClick={() => setOpenField(null)} disabled={values.types.length === 0} />
                </EditableField>
              </div>

              <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
                <div className="text-[13px] font-bold tracking-wider text-[var(--se-text-3)]">其他資訊</div>
                <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
                  <TextInput label={<Label>比率</Label>} placeholder="例如 Salsa 2 : Bachata 4" size="lg" radius={10} {...form.getInputProps("rate")} />
                  <TextInput label={<Label>費用</Label>} placeholder="例如 400 TWD" size="lg" radius={10} {...form.getInputProps("fee")} />
                </div>
                <Textarea label={<Label>活動內容</Label>} placeholder="DJ、教學、特別企劃……會顯示在活動詳情" size="lg" autosize minRows={4} radius={10} {...form.getInputProps("content")} />
                <Textarea label={<Label>備註</Label>} placeholder="例如 20:00 – 21:00 免費體驗課" size="lg" autosize minRows={2} radius={10} {...form.getInputProps("note")} />
                <TextInput label={<Label>活動連結</Label>} placeholder="報名表、FB 活動或 IG 貼文網址" size="lg" radius={10} {...form.getInputProps("eventUrl")} />
              </div>
            </div>

            <div className="sticky bottom-0 flex items-center justify-between gap-4 rounded-b-[20px] border-t border-[var(--se-muted-2)] bg-[var(--se-surface)] px-8 py-4 max-sm:px-5">
              <div className="flex min-w-0 flex-col gap-0.5 text-sm font-medium">
                <span className={missing ? "text-[var(--se-text-3)]" : "text-[var(--se-success)]"}>{missing ? `必填還差 ${missing} 項` : "必填都填好了"}</span>
                {submitError && <span className="text-[var(--se-accent)]">{submitError}</span>}
                {templateMessage && <span className="text-[var(--se-text-2)]">{templateMessage}</span>}
              </div>
              <div className="flex shrink-0 gap-3 max-sm:flex-wrap max-sm:justify-end">
                {!id && (
                  <button type="button" onClick={handleSaveTemplate} disabled={templateSaving} className="h-12 rounded-xl border border-[var(--se-line)] bg-[var(--se-surface)] px-5 text-base disabled:opacity-60">
                    {templateSaving ? "儲存中…" : "存為模板"}
                  </button>
                )}
                <button type="button" onClick={onClose} className="h-12 rounded-xl border border-[var(--se-line)] bg-[var(--se-surface)] px-5 text-base">取消</button>
                <button type="submit" disabled={loading} className={`h-12 rounded-xl px-7 text-base font-medium text-white ${missing ? "bg-[var(--se-accent-disabled)]" : "bg-[var(--se-accent)]"} disabled:opacity-60`}>
                  {loading ? "儲存中…" : id ? "儲存" : "新增舞會"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
