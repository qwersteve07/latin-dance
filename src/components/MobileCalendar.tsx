import { PointerEvent, useEffect, useRef, useState } from "react";
import { DatePicker } from "@mantine/dates";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { useTranslation } from "next-i18next";
import useSWR from "swr";
import DanceTypeBadge from "@/components/danceTypeBadge";
import { DanceType } from "@/types/danceTypes";
import { Event, EventWithEventDate } from "@/types/event";
import { useDay } from "@/use/use-day";
import { fetcher } from "@/utils/fetcher";
import { getLocate } from "@/utils/getLocate";

const DATE_KEY = "YYYY-MM-DD";
/** 手指移動超過這個距離（px）才算左右滑，避免點活動時誤觸 */
const DRAG_START = 8;
/** 放開時超過這個距離（px）就換天，否則彈回 */
const SWIPE_DISTANCE = 60;
const SLIDE_MS = 200;

type Props = {
  /** 目前月份與前後各一個月的活動，已依地區和舞種篩選 */
  events: Event[];
  loading: boolean;
  /** 地區和舞種篩選，月曆上的活動標記也要套用 */
  filterEvents: (events: Event[]) => Event[];
  onMonthChange: (year: number, month: number) => void;
  onOpenEvent: (event: Partial<EventWithEventDate>) => void;
};

/** 手機版日曆：一次顯示一天，可左右滑動、按按鈕或從展開的月曆換天 */
export default function MobileCalendar({ events, loading, filterEvents, onMonthChange, onOpenEvent }: Props) {
  const dayjs = useDay();
  const { t } = useTranslation("common");
  const [date, setDate] = useState(() => dayjs().format(DATE_KEY));
  const [pickerOpened, setPickerOpened] = useState(false);
  const [pickerMonth, setPickerMonth] = useState(() => dayjs().startOf("month").toDate());
  const [offset, setOffset] = useState(0);
  const [sliding, setSliding] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; active: boolean } | null>(null);
  const dragged = useRef(false);
  const slideTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const day = dayjs(date);
  const isToday = day.isSame(dayjs(), "day");
  const weekdays = t("event_detail.weekdays", { returnObjects: true }) as string[];
  const shiftDate = (days: number) => day.add(days, "day").format(DATE_KEY);

  const year = day.year();
  const month = day.month() + 1;
  useEffect(() => {
    onMonthChange(year, month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month]);

  useEffect(() => () => clearTimeout(slideTimer.current), []);

  function goTo(nextDate: string) {
    clearTimeout(slideTimer.current);
    drag.current = null;
    setSliding(false);
    setOffset(0);
    setDate(nextDate);
    setPickerMonth(dayjs(nextDate).startOf("month").toDate());
  }

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    dragged.current = false;
    if (sliding || !e.isPrimary || e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false };
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const current = drag.current;
    if (!current || current.id !== e.pointerId) return;
    const dx = e.clientX - current.x;
    if (!current.active) {
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) <= Math.abs(e.clientY - current.y)) return;
      current.active = true;
      dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setOffset(dx);
  }

  // pointercancel：瀏覽器接手垂直捲動，不換天只彈回
  function endDrag(e: PointerEvent<HTMLDivElement>, canceled = false) {
    const current = drag.current;
    if (!current || current.id !== e.pointerId) return;
    drag.current = null;
    if (!current.active) return;

    const dx = e.clientX - current.x;
    const direction = canceled || Math.abs(dx) < SWIPE_DISTANCE ? 0 : dx < 0 ? 1 : -1;
    setSliding(true);
    setOffset(-direction * e.currentTarget.clientWidth);
    slideTimer.current = setTimeout(() => {
      if (direction) goTo(shiftDate(direction));
      else setSliding(false);
    }, SLIDE_MS);
  }

  const navButton =
    "flex items-center justify-center gap-1 min-h-11 rounded-lg bg-background-sub text-sm font-semibold active:opacity-70";

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <h2 aria-live="polite" className={`m-0 text-xl font-bold ${isToday ? "text-red-500" : ""}`}>
          {day.format("YYYY/MM/DD")}
          <span className="text-base font-semibold">{Array.isArray(weekdays) ? weekdays[day.day()] : ""}</span>
        </h2>
        <button
          type="button"
          aria-expanded={pickerOpened}
          aria-label={t(pickerOpened ? "calendar.close_picker" : "calendar.open_picker")}
          className={`${navButton} px-3`}
          onClick={() => {
            setPickerMonth(day.startOf("month").toDate());
            setPickerOpened(!pickerOpened);
          }}
        >
          <CalendarDays size={18} />
          <ChevronDown size={16} className={`transition-transform ${pickerOpened ? "rotate-180" : ""}`} />
        </button>
      </div>

      {pickerOpened && (
        <DayPicker
          value={date}
          month={pickerMonth}
          onMonthChange={setPickerMonth}
          filterEvents={filterEvents}
          onSelect={selected => {
            goTo(selected);
            setPickerOpened(false);
          }}
        />
      )}

      {/* 箭頭圖示左右各有約 6px 空白，用負 margin 抵銷外側，整組看起來才會置中 */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <button type="button" className={navButton} onClick={() => goTo(shiftDate(-1))}>
          <ChevronLeft size={18} className="-ml-1.5" />
          {t("calendar.prev_day")}
        </button>
        <button type="button" className={navButton} onClick={() => goTo(dayjs().format(DATE_KEY))}>
          {t("calendar.today")}
        </button>
        <button type="button" className={navButton} onClick={() => goTo(shiftDate(1))}>
          {t("calendar.next_day")}
          <ChevronRight size={18} className="-mr-1.5" />
        </button>
      </div>

      {/* touch-pan-y：垂直捲動交給瀏覽器，水平滑動由這裡處理 */}
      <div
        className="overflow-hidden touch-pan-y select-none -mx-6"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={e => endDrag(e, true)}
        onClickCapture={e => {
          if (!dragged.current) return;
          dragged.current = false;
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <div
          className="relative"
          style={{
            transform: offset ? `translateX(${offset}px)` : undefined,
            transition: sliding ? `transform ${SLIDE_MS}ms ease-out` : undefined,
          }}
        >
          {[-1, 0, 1].map(shift => {
            const paneDate = shiftDate(shift);
            return (
              <div
                key={paneDate}
                inert={shift !== 0}
                className={`w-full px-6 min-h-[50vh] ${shift === 0 ? "" : "absolute top-0"} ${shift === -1 ? "right-full" : ""} ${shift === 1 ? "left-full" : ""}`}
              >
                <DayEvents date={paneDate} events={events} loading={loading} onOpenEvent={onOpenEvent} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DayEvents({ date, events, loading, onOpenEvent }: Pick<Props, "events" | "loading" | "onOpenEvent"> & { date: string }) {
  const dayjs = useDay();
  const { t } = useTranslation("common");
  const isPast = dayjs(date).isBefore(dayjs(), "day");
  const dayEvents = events
    .filter(e => dayjs(e.date).format(DATE_KEY) === date)
    .sort((a, b) => (a.startAt || "").localeCompare(b.startAt || ""));

  if (dayEvents.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-40 rounded-xl border border-border-third text-gray-500">
        {t(loading ? "calendar.loading" : "calendar.no_events_day")}
      </div>
    );
  }

  return (
    <ul className={`m-0 p-0 list-none flex flex-col gap-3 ${isPast ? "opacity-60" : ""}`}>
      {dayEvents.map(event => {
        const venue = getLocate(event.locate, event.locateName);
        return (
          <li key={event.id}>
            <button
              type="button"
              className="w-full text-left p-4 rounded-xl border border-border-third active:bg-background-third"
              onClick={() => onOpenEvent({ ...event, eventDate: event.date })}
            >
              <div className="text-sm text-gray-500">
                {[event.startAt, event.endAt].filter(Boolean).join(" – ")}
              </div>
              <div className={`mt-1 font-semibold break-words ${event.canceled ? "line-through decoration-2" : ""}`}>
                {event.title}
              </div>
              {venue && (
                <div className="mt-1 flex items-center gap-1 text-sm text-gray-500">
                  <MapPin size={14} className="shrink-0" />
                  <span className="truncate">{venue}</span>
                </div>
              )}
              {event.types.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {event.types.map(type => <DanceTypeBadge type={type as DanceType} key={type} />)}
                </div>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function DayPicker({ value, month, onMonthChange, onSelect, filterEvents }: {
  value: string;
  month: Date;
  onMonthChange: (month: Date) => void;
  onSelect: (date: string) => void;
  filterEvents: Props["filterEvents"];
}) {
  const dayjs = useDay();
  const { i18n } = useTranslation("common");
  const isEnglish = i18n.language === "en";
  // 翻到其他月份時只更新標記，不影響下方正在看的那一天
  const { data } = useSWR(
    `/social-dance/events?year=${month.getFullYear()}&month=${month.getMonth() + 1}`,
    fetcher,
    { keepPreviousData: true }
  );
  const eventDates = new Set(
    filterEvents(Array.isArray(data?.result) ? data.result : []).map(e => dayjs(e.date).format(DATE_KEY))
  );

  return (
    // z-10 與右下角的紅色按鈕同層、但排在後面，所以會蓋過按鈕，又不會蓋到頁首（z-11）
    <div className="event-dialog-pop field-open relative z-10 bg-[var(--se-surface)] flex justify-center mb-3 p-3 rounded-xl border border-border-third">
      <DatePicker
        size="md"
        firstDayOfWeek={1}
        highlightToday
        value={dayjs(value).toDate()}
        date={month}
        onDateChange={onMonthChange}
        onChange={selected => selected && onSelect(dayjs(selected).format(DATE_KEY))}
        // 再點一次已選的日期也要能收起月曆
        allowDeselect={false}
        monthLabelFormat={isEnglish ? "MMM YYYY" : "YYYY 年 M 月"}
        monthsListFormat={isEnglish ? "MMM" : "M 月"}
        weekdayFormat={d => (isEnglish ? ["S", "M", "T", "W", "T", "F", "S"] : ["日", "一", "二", "三", "四", "五", "六"])[dayjs(d).day()]}
        renderDay={d => (
          <div className="relative flex items-center justify-center w-full h-full">
            {d.getDate()}
            {eventDates.has(dayjs(d).format(DATE_KEY)) && (
              <span className="absolute bottom-1 w-1 h-1 rounded-full bg-current" />
            )}
          </div>
        )}
      />
    </div>
  );
}
