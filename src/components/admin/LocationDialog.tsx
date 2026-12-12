import { NumberInput, TextInput } from "@mantine/core";
import { useForm } from "@mantine/form";
import { useEffect, useState } from "react";
import { useSWRConfig } from "swr";
import { fetcher } from "@/utils/fetcher";
import { areaList, southTaiwanCities } from "@/const/cities";
import { useAppStore } from "@/store/appStore";
import { contentsKey } from "@/use/use-contents";
import { LocationContent } from "@/types/content";
import { segClass } from "@/components/event-dialog/styles";
import DialogFrame, { FooterActions, FooterStatus, Hint, Label, SectionTitle, hintBelow } from "@/components/dialog/DialogFrame";

type Values = { id: string; name: string; city: string; url: string; order: number | string };

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/** 場地新增 / 編輯視窗（權限管理 › 場地管理），樣式同新增舞會 */
export default function LocationDialog({ opened, onClose, item }: { opened: boolean; onClose: () => void; item: LocationContent | null }) {
  const { mutate } = useSWRConfig();
  const currentCity = useAppStore((s) => s.currentCity) || "taipei";
  const isNew = !item;
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const form = useForm<Values>({
    mode: "controlled",
    initialValues: { id: "", name: "", city: "taipei", url: "", order: "" },
    validate: {
      id: (v) => (!isNew || !v.trim() || ID_PATTERN.test(v.trim()) ? null : "只能用英數、- 或 _，且不能用符號開頭"),
      name: (v) => (v.trim() ? null : "請填場地名稱"),
      city: (v) => (v ? null : "請選城市"),
      url: (v) => (/^https?:\/\/\S+$/.test(v.trim()) ? null : "請填 Google Maps 連結（http 開頭）"),
    },
  });
  const values = form.getValues();

  useEffect(() => {
    if (!opened) return;
    // 新增時預設目前地區的城市（南台灣預設台南）
    const defaultCity = currentCity === "south-taiwan" ? southTaiwanCities[0] : currentCity;
    form.setValues({
      id: item?.id || "",
      name: item?.name || "",
      city: item?.city || defaultCity,
      url: item?.url || "",
      order: typeof item?.order === "number" ? item.order : "",
    });
    form.resetDirty();
    setSubmitted(false);
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, item]);

  const missing = [!values.name.trim(), !values.city, !values.url.trim()].filter(Boolean).length;
  const err = (k: keyof Values) => (submitted ? (form.errors[k] as string | undefined) : undefined);

  async function request(url: string, options: RequestInit) {
    const result = await fetcher(url, options);
    if (!result || result.error) throw new Error(result?.error || "儲存失敗");
    await mutate(contentsKey("locations"), { result: result.result }, { revalidate: false });
  }

  const handleSubmit = async (v: Values) => {
    setSaving(true);
    setError("");
    const body = {
      ...(item ?? {}),
      ...(isNew && v.id.trim() ? { id: v.id.trim() } : {}),
      name: v.name.trim(),
      city: v.city,
      url: v.url.trim(),
      order: v.order === "" ? null : Number(v.order),
    };
    try {
      if (isNew) await request(contentsKey("locations"), { method: "POST", body: JSON.stringify(body) });
      else await request(`${contentsKey("locations")}/${encodeURIComponent(item.id)}`, { method: "PUT", body: JSON.stringify(body) });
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
      await request(`${contentsKey("locations")}/${encodeURIComponent(item.id)}`, { method: "DELETE" });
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
      size={640}
      title={isNew ? "新增場地" : "編輯場地"}
      onSubmit={(e) => { setSubmitted(true); form.onSubmit(handleSubmit)(e); }}
      footer={<>
        <FooterStatus missing={missing} error={error} />
        <FooterActions
          onClose={onClose}
          onDelete={isNew ? undefined : handleDelete}
          saving={saving}
          missing={missing}
          submitLabel={isNew ? "新增場地" : "儲存"}
          deleteHint="刪除後選單裡就不會出現這個場地；已經使用這個場地的活動會保留原本的名稱與城市，不受影響。"
        />
      </>}
    >
      <TextInput label={<Label required>場地名稱</Label>} placeholder="例如 Flow Taipei" size="lg" radius={10} {...form.getInputProps("name")} error={err("name")} />

      <div className="flex flex-col gap-2">
        <Label required>城市</Label>
        <div className="flex flex-wrap gap-1 self-start rounded-[10px] bg-[var(--se-muted)] p-1">
          {areaList.map((a) => (
            <button type="button" key={a.id} aria-pressed={values.city === a.id} className={segClass(values.city === a.id)} onClick={() => form.setFieldValue("city", a.id)}>{a.name}</button>
          ))}
        </div>
        <Hint>新增活動與 workshop 時，只會在這個城市所屬的地區列出這個場地</Hint>
        {err("city") && <span className="text-sm text-[var(--se-accent)]">{err("city")}</span>}
      </div>

      <TextInput label={<Label required>Google Maps 連結</Label>} description="活動詳情的地點會連到這裡" {...hintBelow} placeholder="https://maps.app.goo.gl/…" size="lg" radius={10} {...form.getInputProps("url")} error={err("url")} />

      <div className="flex flex-col gap-4 border-t border-[var(--se-muted)] pt-6">
        <SectionTitle>進階設定</SectionTitle>
        <div className="grid grid-cols-2 gap-4 max-sm:grid-cols-1">
          <TextInput
            label={<Label>場地代號</Label>}
            description={isNew ? "英數與 -，例如 flow-taipei；留空會自動產生，建立後不能修改" : "建立後不能修改"}
            {...hintBelow}
            placeholder="留空自動產生"
            size="lg"
            radius={10}
            disabled={!isNew}
            {...form.getInputProps("id")}
            error={err("id")}
          />
          <NumberInput label={<Label>排序</Label>} description="數字越小越前面；沒填的依建立順序排在後面" {...hintBelow} allowDecimal={false} size="lg" radius={10} {...form.getInputProps("order")} />
        </div>
      </div>
    </DialogFrame>
  );
}
