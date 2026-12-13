import { ActionIcon, Chip, Popover, UnstyledButton } from "@mantine/core";
import { ChevronDown, ChevronUp } from "lucide-react";
import { actionIconVars } from "@/components/dialog/DialogFrame";
import { useMemo, useRef, useState } from "react";
import { areaList } from "@/const/cities";
import ChipButton from "./ChipButton";

export type PickerOption = { value: string; label: string; region: string };

const DROPDOWN_HEIGHT = 340;

const REGIONS = ["kaohsiung", "tainan", "pingtung", "taichung", "taipei"];
const regionName = (id: string) => areaList.find((a) => a.id === id)?.name || id;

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
  regions: onlyRegions,
}: {
  options: PickerOption[];
  common: { region: string; values: string[] }[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  noun: string;
  defaultRegion: string;
  error?: React.ReactNode;
  onCustom?: (text: string) => void;
  customHint?: string;
  /** 只顯示這些地區的分頁（預設全部） */
  regions?: string[];
}) {
  const regions = [defaultRegion, ...(onlyRegions || REGIONS).filter((r) => r !== defaultRegion)];
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [region, setRegion] = useState(defaultRegion);
  // 只在打開時決定方向，避免切換地區時翻面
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
          <div className="text-xs font-bold tracking-wider text-[var(--se-text-3)]">常用</div>
          {commonGroups.map((g) => (
            <div key={g.region} className="grid grid-cols-[56px_minmax(0,1fr)] items-start gap-3">
              <div className="flex h-11 items-center text-[13px] text-[var(--se-text-4)]">{regionName(g.region)}</div>
              <div className="flex flex-wrap gap-2">
                {g.items.map((o) => (
                  <ChipButton key={o.value} on={value === o.value} onClick={() => pick(o.value)}>
                    {o.label}
                  </ChipButton>
                ))}
              </div>
            </div>
          ))}
        </>
      )}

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
              <svg className="absolute left-3.5 top-[15px] text-[var(--se-text-3)]" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); openDropdown(); }}
                onFocus={openDropdown}
                onClick={openDropdown}
                placeholder={showSelectedHint ? `已選：${selected.label}` : placeholder}
                className={`h-12 w-full rounded-[10px] bg-[var(--se-surface)] pl-[42px] pr-12 text-[15px] outline-none ${open ? "border-2 border-[var(--se-accent)]" : "border border-[var(--se-line-strong)]"} ${showSelectedHint ? "placeholder:font-bold placeholder:text-[var(--se-accent-strong)]" : "placeholder:text-[var(--se-text-4)]"}`}
              />
            </label>
            <div className="absolute right-1 top-0.5">
              <ActionIcon
                aria-label="展開清單"
                size="xl"
                radius="md"
                variant="subtle"
                vars={actionIconVars()}
                onClick={() => (open ? setOpen(false) : openDropdown())}
              >
                {open ? <ChevronUp className="h-[18px] w-[18px]" aria-hidden="true" /> : <ChevronDown className="h-[18px] w-[18px]" aria-hidden="true" />}
              </ActionIcon>
            </div>
          </div>
        </Popover.Target>

        <Popover.Dropdown p={0} className="event-dialog-pop overflow-hidden bg-[var(--se-surface)] rounded-xl !border !border-[var(--se-line-dashed)] shadow-[0_20px_48px_rgba(0,0,0,0.28),0_4px_12px_rgba(0,0,0,0.12)]">
          <div className="flex max-h-[var(--picker-available)] flex-col">
            {q ? (
              <div className="shrink-0 border-b border-[var(--se-muted-2)] bg-[var(--se-subtle)] px-4 py-2.5 text-[13px] text-[var(--se-text-3)]">
                {rows.length ? `搜尋「${query}」，不分地區，共 ${rows.length} 個` : `${noun}清單裡找不到「${query}」`}
              </div>
            ) : (
              <Chip.Group multiple={false} value={region} onChange={setRegion}>
                <div className="flex shrink-0 flex-wrap gap-2 border-b border-[var(--se-muted-2)] bg-[var(--se-subtle)] p-3">
                  {regions.map((r) => (
                    <Chip key={r} value={r} size="md" variant="filled" color="var(--se-accent)" className="se-chip">
                      <span className="inline-flex items-center gap-1 leading-none">
                        {regionName(r)}
                        <span className="text-xs opacity-75">{options.filter((o) => o.region === r).length}</span>
                      </span>
                    </Chip>
                  ))}
                </div>
              </Chip.Group>
            )}
            <div className="max-h-[264px] min-h-0 flex-1 overflow-y-auto p-1.5">
              {rows.map((o) => (
                <UnstyledButton unstyled
                  type="button"
                  key={o.value}
                  onClick={() => pick(o.value)}
                  className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--se-ring)] ${value === o.value ? "bg-[var(--se-accent-soft)] font-bold text-[var(--se-accent-strong)]" : "text-[var(--se-text)] hover:bg-[var(--se-subtle)]"}`}
                >
                  <span>{o.label}</span>
                  {q && <span className="shrink-0 text-xs font-normal text-[var(--se-text-3)]">{regionName(o.region)}</span>}
                </UnstyledButton>
              ))}
              {rows.length === 0 && !canCustom && (
                <div className="p-4 text-sm text-[var(--se-text-3)]">{q ? `找不到「${query}」` : `${regionName(region)}目前沒有登記的${noun}`}</div>
              )}
              {canCustom && rows.length === 0 && (
                <UnstyledButton unstyled type="button" onClick={useCustom} className="flex w-full items-start gap-3 rounded-lg bg-[var(--se-accent-soft)] p-3 text-left outline-none hover:bg-[var(--se-accent-soft-2)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--se-ring)]">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--se-accent)] text-lg leading-none text-white">+</span>
                  <span className="flex flex-col gap-0.5">
                    <span className="text-[15px] font-bold text-[var(--se-text)]">使用「{query.trim()}」</span>
                    {customHint && <span className="text-[13px] text-[var(--se-text-3)]">{customHint}</span>}
                  </span>
                </UnstyledButton>
              )}
            </div>
            {canCustom && rows.length > 0 && (
              <UnstyledButton unstyled type="button" onClick={useCustom} className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--se-muted-2)] px-4 py-3 text-left text-sm text-[var(--se-text-3)] outline-none hover:bg-[var(--se-subtle)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--se-ring)]">
                <span>+ 直接使用「{query.trim()}」當作{noun}</span>
                <span className="shrink-0 text-xs text-[var(--se-text-4)]">不在清單</span>
              </UnstyledButton>
            )}
          </div>
        </Popover.Dropdown>
      </Popover>
      {error && <div className="text-sm text-[var(--se-accent)]">{error}</div>}
    </div>
  );
}
