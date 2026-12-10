import { Popover } from "@mantine/core";
import { useMemo, useRef, useState } from "react";
import { areaList } from "@/const/cities";
import { chipClass } from "./styles";

export type PickerOption = { value: string; label: string; region: string };

// 下拉大約的最高高度（地區膠囊＋清單），用來決定往上還是往下開
const DROPDOWN_HEIGHT = 340;

// 依地區瀏覽時的膠囊順序
const REGIONS = ["kaohsiung", "tainan", "pingtung", "taichung", "taipei"];
const regionName = (id: string) => areaList.find((a) => a.id === id)?.name || id;

/**
 * 常用選項依地區分組直接點；其他的用一個下拉框：
 * 不打字時依地區瀏覽，打關鍵字就不分地區搜尋。
 * 下拉是浮在表單上的，不會把表單撐長。
 */
export default function OptionPicker({
  options,
  common,
  value,
  onChange,
  placeholder,
  noun,
  defaultRegion,
  error,
  onCustom,
  customHint,
}: {
  options: PickerOption[];
  common: { region: string; values: string[] }[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  noun: string;
  defaultRegion: string;
  error?: React.ReactNode;
  /** 有給的話，搜尋框打的字也可以直接當成值（清單裡沒有的時候用） */
  onCustom?: (text: string) => void;
  customHint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState(defaultRegion);
  // 打開那一刻決定方向，之後切換地區（清單變長變短）都不再翻面
  const [side, setSide] = useState<"top" | "bottom">("bottom");
  const targetRef = useRef<HTMLDivElement>(null);
  const openDropdown = () => {
    if (!open) {
      const rect = targetRef.current?.getBoundingClientRect();
      if (rect) {
        const below = window.innerHeight - rect.bottom;
        setSide(below >= DROPDOWN_HEIGHT || below >= rect.top ? "bottom" : "top");
      }
    }
    setOpen(true);
  };

  const byValue = useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
  const commonGroups = common
    .map((g) => ({ region: g.region, items: g.values.map((v) => byValue.get(v)).filter(Boolean) as PickerOption[] }))
    .filter((g) => g.items.length > 0);
  const commonValues = new Set(commonGroups.flatMap((g) => g.items.map((i) => i.value)));

  const q = query.trim().toLowerCase();
  const rows = q
    ? options.filter((o) => o.label.toLowerCase().includes(q))
    : options.filter((o) => o.region === region);

  const exactMatch = q !== "" && options.some((o) => o.label.toLowerCase() === q);
  const canCustom = Boolean(onCustom) && q !== "" && !exactMatch;
  const useCustom = () => {
    onCustom?.(query.trim());
    setOpen(false);
    setQuery("");
  };

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setQuery("");
  };

  const selected = byValue.get(value);
  const showSelectedHint = selected && !commonValues.has(selected.value) && !open;

  return (
    <div className="flex flex-col gap-3">
      {commonGroups.length > 0 && (
        <>
          <div className="text-xs font-bold tracking-wider text-[#5c636a]">常用</div>
          {commonGroups.map((g) => (
            <div key={g.region} className="grid grid-cols-[56px_minmax(0,1fr)] items-start gap-3">
              <div className="flex h-11 items-center text-[13px] text-[#868e96]">{regionName(g.region)}</div>
              <div className="flex flex-wrap gap-2">
                {g.items.map((o) => (
                  <button type="button" key={o.value} className={chipClass(value === o.value)} onClick={() => pick(o.value)}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

      {/* 下拉用 Popover 放到 portal：不會被 dialog 裁掉；下面空間不夠時往上開，打開後方向固定 */}
      <Popover
        opened={open}
        onChange={setOpen}
        position={side}
        width="target"
        offset={6}
        withinPortal
        trapFocus={false}
        returnFocus={false}
        zIndex={400}
        transitionProps={{ transition: "pop", duration: 150 }}
        middlewares={{
          flip: false,
          shift: true,
          size: {
            padding: 12,
            apply({ availableHeight, elements }) {
              elements.floating.style.setProperty("--picker-available", `${Math.max(180, availableHeight)}px`);
            },
          },
        }}
      >
        <Popover.Target>
          <div ref={targetRef} className="relative">
            <label className="relative block">
              <span className="sr-only">{placeholder}</span>
              <svg className="absolute left-3.5 top-[15px]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#5c636a" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); openDropdown(); }}
                onFocus={openDropdown}
                onClick={openDropdown}
                placeholder={showSelectedHint ? `已選：${selected.label}` : placeholder}
                className={`h-12 w-full rounded-[10px] bg-white pl-[42px] pr-12 text-[15px] outline-none ${open ? "border-2 border-[#c92a2a]" : "border border-[#ced4da]"} ${showSelectedHint ? "placeholder:font-bold placeholder:text-[#a61e1e]" : "placeholder:text-[#868e96]"}`}
              />
            </label>
            <button type="button" aria-label="展開清單" onClick={() => (open ? setOpen(false) : openDropdown())} className="outline-none focus-visible:ring-2 focus-visible:ring-[#c92a2a]/40 rounded-lg absolute right-1 top-0.5 flex h-11 w-11 items-center justify-center">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#495057" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg>
            </button>
          </div>
        </Popover.Target>

        <Popover.Dropdown p={0} className="overflow-hidden rounded-xl !border !border-[#adb5bd] shadow-[0_20px_48px_rgba(0,0,0,0.28),0_4px_12px_rgba(0,0,0,0.12)]">
          <div className="flex max-h-[var(--picker-available)] flex-col">
            {q ? (
              <div className="shrink-0 border-b border-[#e9ecef] bg-[#f8f9fa] px-4 py-2.5 text-[13px] text-[#5c636a]">
                {rows.length ? `搜尋「${query}」，不分地區，共 ${rows.length} 個` : `${noun}清單裡找不到「${query}」`}
              </div>
            ) : (
              <div className="flex shrink-0 flex-wrap gap-2 border-b border-[#e9ecef] bg-[#f8f9fa] p-3">
                {REGIONS.map((r) => (
                  <button
                    type="button"
                    key={r}
                    onClick={() => setRegion(r)}
                    className={`h-9 rounded-full px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#c92a2a]/40 focus-visible:ring-offset-1 ${region === r ? "border border-[#c92a2a] bg-[#c92a2a] font-bold text-white" : "border border-[#ced4da] bg-white text-[#212529]"}`}
                  >
                    {regionName(r)} <span className="text-xs opacity-75">{options.filter((o) => o.region === r).length}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="max-h-[264px] min-h-0 flex-1 overflow-y-auto p-1.5">
              {rows.map((o) => (
                <button
                  type="button"
                  key={o.value}
                  onClick={() => pick(o.value)}
                  className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c92a2a]/40 ${value === o.value ? "bg-[#fff5f5] font-bold text-[#a61e1e]" : "text-[#212529] hover:bg-[#f8f9fa]"}`}
                >
                  <span>{o.label}</span>
                  {q && <span className="shrink-0 text-xs font-normal text-[#5c636a]">{regionName(o.region)}</span>}
                </button>
              ))}
              {rows.length === 0 && !canCustom && (
                <div className="p-4 text-sm text-[#5c636a]">{q ? `找不到「${query}」` : `${regionName(region)}目前沒有登記的${noun}`}</div>
              )}
              {canCustom && rows.length === 0 && (
                <button type="button" onClick={useCustom} className="flex w-full items-start gap-3 rounded-lg bg-[#fff5f5] p-3 text-left outline-none hover:bg-[#ffe3e3] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c92a2a]/40">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#c92a2a] text-lg leading-none text-white">+</span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-bold text-[#212529]">使用「{query.trim()}」</span>
                    {customHint && <span className="text-[13px] text-[#5c636a]">{customHint}</span>}
                  </span>
                </button>
              )}
            </div>
            {canCustom && rows.length > 0 && (
              <button type="button" onClick={useCustom} className="flex shrink-0 items-center justify-between gap-3 border-t border-[#e9ecef] px-4 py-3 text-left text-sm text-[#5c636a] outline-none hover:bg-[#f8f9fa] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#c92a2a]/40">
                <span>+ 直接使用「{query.trim()}」當作{noun}</span>
                <span className="shrink-0 text-xs text-[#868e96]">不在清單</span>
              </button>
            )}
          </div>
        </Popover.Dropdown>
      </Popover>
      {error && <div className="text-sm text-[#c92a2a]">{error}</div>}
    </div>
  );
}
