import { NumberInput, Textarea, TextInput } from "@mantine/core";
import { DatePickerInput } from "@mantine/dates";
import { useForm } from "@mantine/form";
import { useEffect, useMemo, useState } from "react";
import { useSWRConfig } from "swr";
import { fetcher } from "@/utils/fetcher";
import { danceLevel, danceTypes, simpleDanceTypes } from "@/const/dance";
import { citiesList, contentCityList, southTaiwanCities } from "@/const/cities";
import { emptyContent } from "@/const/content-fields";
import { useAppState } from "@/store/appState";
import { useAppStore } from "@/store/appStore";
import { findLocate, getLocate } from "@/utils/getLocate";
import { useDay } from "@/use/use-day";
import { contentsKey } from "@/use/use-contents";
import { I18nText, WorkshopContent } from "@/types/content";
import OptionPicker, { PickerOption } from "@/components/event-dialog/OptionPicker";
import EditableField from "@/components/event-dialog/EditableField";
import { EndTimePicker, StartTimePicker, durationMinutes, formatEnd } from "@/components/event-dialog/TimePicker";
import { chipClass, segClass } from "@/components/event-dialog/styles";
import DialogFrame, { FooterActions, FooterStatus, Hint, Label, SectionTitle, hintBelow } from "@/components/dialog/DialogFrame";

type FieldKey = "type" | "level" | "venue" | "time";

const TYPE_OPTIONS = [...new Set([...simpleDanceTypes, ...danceTypes])];
const typeLabel = (t: string) => t.split(" ").map((w) => (w === "on" ? w : w[0].toUpperCase() + w.slice(1))).join(" ");
const LEVEL_LABELS: Record<string, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", "open-lv": "Open Levels" };
const areaName = (id: string) => contentCityList.find((a) => a.id === id)?.name || id;
const areasOf = (city: string) => (city === "south-taiwan" ? southTaiwanCities : [city]);

type Values = {
  date: Date | null;
  endDate: Date | null;
  name: I18nText;
  type: string;
  level: string;
  locate: string;
  startAt: string;
  endAt: string;
  price: I18nText;
  details: I18nText;
  url: string;
  city: string;
  order: number | string;
};

const i18n = (raw: unknown): I18nText =>
  typeof raw === "string" ? { tw: raw, en: "" } : { tw: (raw as I18nText)?.tw ?? "", en: (raw as I18nText)?.en ?? "" };

function DoneButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="h-10 self-end rounded-lg bg-[var(--se-accent)] px-5 text-sm font-medium text-white disabled:opacity-40">
      完成
    </button>
  );
}

/** Workshop 新增 / 編輯視窗，樣式與新增舞會（EventDialog）一致 */
export default function WorkshopDialog({ opened, onClose, item }: { opened: boolean; onClose: () => void; item: WorkshopContent | null }) {
  const dayjs = useDay();
  const { mutate } = useSWRConfig();
  const locations = useAppState((s) => s.locations);
  const currentCity = useAppStore((s) => s.currentCity) || "taipei";
  const areas = useMemo(() => areasOf(currentCity), [currentCity]);
  const cityName = citiesList.find((c) => c.id === currentCity)?.name || areaName(currentCity);
  const isNew = !item;

  const [openField, setOpenField] = useState<FieldKey | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const toggleField = (k: FieldKey) => setOpenField((cur) => (cur === k ? null : k));

  const form = useForm<Values>({
    mode: "controlled",
    initialValues: {
      date: null, endDate: null, name: { tw: "", en: "" }, type: "", level: "", locate: "", startAt: "", endAt: "",
      price: { tw: "", en: "" }, details: { tw: "", en: "" }, url: "", city: "all", order: "",
    },
    validate: {
      date: (v) => (v ? null : "請選日期"),
      endDate: (v, values) => (v && values.date && dayjs(v).isBefore(values.date, "day") ? "結束日期不能早於開始日期" : null),
      name: { tw: (v) => (v.trim() ? null : "請填名稱") },
      type: (v) => (v ? null : "請選舞種"),
      level: (v) => (v ? null : "請選程度"),
    },
  });
  const values = form.getValues();

  useEffect(() => {
    if (!opened) return;
    const src = { ...emptyContent("workshops"), ...(item ?? {}) } as WorkshopContent;
    form.setValues({
      date: src.date ? dayjs(src.date).toDate() : null,
      endDate: src.endDate ? dayjs(src.endDate).toDate() : null,
      name: i18n(src.name),
      type: src.type || "",
      level: src.level || "",
      locate: src.locate || "",
      startAt: src.startAt || "",
      endAt: src.endAt || "",
      price: i18n(src.price),
      details: i18n(src.details),
      url: src.url || "",
      city: src.city || "all",
      order: typeof src.order === "number" ? src.order : "",
    });
    form.resetDirty();
    setOpenField(null);
    setSubmitted(false);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, item]);

  // 場地只列出目前地區的；原本選的場地若在其他地區也保留在選單裡
  const venueOptions: PickerOption[] = locations
    .filter((l) => areas.includes(l.city) || l.id === values.locate)
    .map((l) => ({ value: l.id, label: l.name, region: l.city }));
  const venue = findLocate(values.locate);
  const unlistedLocate = values.locate && !venue ? getLocate(values.locate) : "";

  const missing = [!values.date, !values.name.tw.trim(), !values.type, !values.level].filter(Boolean).length;
  const err = (k: string) => (submitted ? (form.errors[k] as string | undefined) : undefined);
  const duration = durationMinutes(values.startAt, values.endAt);
  const timeSummary = values.startAt && values.endAt && duration !== null
    ? `${values.startAt} – ${formatEnd(values.startAt, values.endAt)}・${duration / 60} 小時`
    : values.startAt ? `${values.startAt} 開始，還沒選結束時間` : "";
  const venueSummary = venue ? `${venue.name}（${areaName(venue.city)}）` : unlistedLocate ? `${unlistedLocate}（不在場地清單）` : "";

  async function request(url: string, options: RequestInit) {
    const result = await fetcher(url, options);
    if (!result || result.error) throw new Error(result?.error || "儲存失敗");
    await mutate(contentsKey("workshops"), { result: result.result }, { revalidate: false });
  }

  const handleSubmit = async (v: Values) => {
    setSaving(true);
    setError("");
    const body = {
      ...(item ?? {}),
      name: { tw: v.name.tw.trim(), en: (v.name.en || "").trim() },
      type: v.type,
      level: v.level,
      date: dayjs(v.date).format("YYYY-MM-DD"),
      endDate: v.endDate ? dayjs(v.endDate).format("YYYY-MM-DD") : "",
      startAt: v.startAt,
      endAt: v.endAt,
      locate: v.locate,
      price: v.price,
      details: v.details,
      url: v.url.trim(),
      city: v.city,
      order: v.order === "" ? null : Number(v.order),
    };
    try {
      if (isNew) await request(contentsKey("workshops"), { method: "POST", body: JSON.stringify(body) });
      else await request(`${contentsKey("workshops")}/${encodeURIComponent(item.id)}`, { method: "PUT", body: JSON.stringify(body) });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!item) return;
    setSaving(true);
    try {
      await request(`${contentsKey("workshops")}/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogFrame
      opened={opened}
      onClose={onClose}
      title={isNew ? "新增 Workshop" : "編輯 Workshop"}
      onSubmit={(e) => { setSubmitted(true); form.onSubmit(handleSubmit)(e); }}
      footer={<>
        <FooterStatus missing={missing} error={error} />
        <FooterActions onClose={onClose} onDelete={isNew ? undefined : handleDelete} saving={saving} missing={missing} submitLabel={isNew ? "新增 Workshop" : "儲存"} />
      </>}
    >
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <DatePickerInput popoverProps={{ classNames: { dropdown: "event-dialog-pop" } }} label={<Label required>日期</Label>} valueFormat="YYYY/MM/DD" placeholder="選擇日期" size="lg" radius={10} {...form.getInputProps("date")} error={err("date")} />
              <DatePickerInput popoverProps={{ classNames: { dropdown: "event-dialog-pop" } }} label={<Label>結束日期</Label>} description="多天的 workshop 填最後一天；過了這天才會從列表消失" {...hintBelow} valueFormat="YYYY/MM/DD" placeholder="單日活動不用填" size="lg" radius={10} clearable minDate={values.date ?? undefined} {...form.getInputProps("endDate")} error={err("endDate")} />
            </div>
            <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
              <TextInput label={<Label required>名稱（中文）</Label>} placeholder="例如 Bachata Sensual Weekender" size="lg" radius={10} {...form.getInputProps("name.tw")} error={err("name.tw")} />
              <TextInput label={<Label>名稱（English）</Label>} placeholder="沒填時英文版顯示中文" size="lg" radius={10} {...form.getInputProps("name.en")} />
            </div>

            <div className="flex flex-col gap-3">
              <EditableField label="舞種" summary={values.type ? typeLabel(values.type) : ""} complete={Boolean(values.type)} open={openField === "type"} onToggle={() => toggleField("type")} error={err("type")}>
                <div className="flex flex-wrap gap-2">
                  {TYPE_OPTIONS.map((t) => (
                    <button type="button" key={t} aria-pressed={values.type === t} className={chipClass(values.type === t)} onClick={() => { form.setFieldValue("type", t); setOpenField(null); }}>
                      {typeLabel(t)}
                    </button>
                  ))}
                </div>
              </EditableField>

              <EditableField label="程度" summary={LEVEL_LABELS[values.level] || ""} complete={Boolean(values.level)} open={openField === "level"} onToggle={() => toggleField("level")} error={err("level")}>
                <div className="flex flex-wrap gap-2">
                  {danceLevel.map((l) => (
                    <button type="button" key={l} aria-pressed={values.level === l} className={chipClass(values.level === l)} onClick={() => { form.setFieldValue("level", l); setOpenField(null); }}>
                      {LEVEL_LABELS[l]}
                    </button>
                  ))}
                </div>
              </EditableField>

              <EditableField label="地點" optional summary={venueSummary} complete={Boolean(venue)} open={openField === "venue"} onToggle={() => toggleField("venue")}>
                <OptionPicker
                  options={venueOptions}
                  common={[]}
                  value={values.locate}
                  onChange={(v) => { form.setFieldValue("locate", v); setOpenField(null); }}
                  placeholder={`搜尋${cityName}的場地`}
                  noun="場地"
                  defaultRegion={areas[0]}
                  regions={areas}
                />
                <div className="flex items-center justify-between gap-3 text-[13px] text-[var(--se-text-3)]">
                  <span>只列出{cityName}的場地，要選其他地區請先切換右上角的地區；清單裡沒有的場地請到「權限管理 › 場地管理」新增。</span>
                  {values.locate && (
                    <button type="button" className="shrink-0 text-sm text-[var(--se-text-2)] underline" onClick={() => form.setFieldValue("locate", "")}>清除</button>
                  )}
                </div>
              </EditableField>

              <EditableField label="時間" optional summary={timeSummary} complete={Boolean(values.startAt && values.endAt)} open={openField === "time"} onToggle={() => toggleField("time")}>
                <div className="grid grid-cols-[48px_minmax(0,1fr)] items-start gap-3 max-sm:grid-cols-1">
                  <div className="flex h-11 items-center text-sm font-bold text-[var(--se-text-2)]">開始</div>
                  <StartTimePicker value={values.startAt} onChange={(v) => form.setFieldValue("startAt", v)} />
                  <div className="flex h-11 items-center text-sm font-bold text-[var(--se-text-2)]">結束</div>
                  <EndTimePicker startAt={values.startAt} value={values.endAt} onChange={(v) => form.setFieldValue("endAt", v)} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  {values.startAt || values.endAt ? (
                    <button type="button" className="text-sm text-[var(--se-text-2)] underline" onClick={() => { form.setFieldValue("startAt", ""); form.setFieldValue("endAt", ""); }}>清除時間</button>
                  ) : <span />}
                  <DoneButton onClick={() => setOpenField(null)} />
                </div>
              </EditableField>
            </div>

            <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
              <SectionTitle>其他資訊</SectionTitle>
              <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
                <TextInput label={<Label>費用（中文）</Label>} placeholder="例如 早鳥 3,000 TWD" size="lg" radius={10} {...form.getInputProps("price.tw")} />
                <TextInput label={<Label>費用（English）</Label>} placeholder="沒填時英文版顯示中文" size="lg" radius={10} {...form.getInputProps("price.en")} />
              </div>
              <Textarea label={<Label>課程說明（中文）</Label>} placeholder="老師、課程內容、報名方式……" size="lg" autosize minRows={4} radius={10} {...form.getInputProps("details.tw")} />
              <Textarea label={<Label>課程說明（English）</Label>} placeholder="沒填時英文版顯示中文" size="lg" autosize minRows={3} radius={10} {...form.getInputProps("details.en")} />
              <TextInput label={<Label>報名連結</Label>} placeholder="報名表、FB 活動或 IG 貼文網址；沒填會顯示「活動籌備中」" size="lg" radius={10} {...form.getInputProps("url")} />
            </div>

            <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
              <SectionTitle>顯示設定</SectionTitle>
              <div className="flex flex-col gap-2">
                <Label>顯示在哪個地區</Label>
                <div className="flex flex-wrap gap-1 self-start rounded-[10px] bg-[var(--se-muted)] p-1">
                  {contentCityList.map((c) => (
                    <button type="button" key={c.id} className={segClass(values.city === c.id)} onClick={() => form.setFieldValue("city", c.id)}>{c.name}</button>
                  ))}
                </div>
                <Hint>選「全部地區」會在每個地區都顯示</Hint>
              </div>
              <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
                <NumberInput label={<Label>排序</Label>} description="數字越小越前面；沒填的依建立順序排在後面" {...hintBelow} allowDecimal={false} size="lg" radius={10} {...form.getInputProps("order")} />
              </div>
            </div>
    </DialogFrame>
  );
}
