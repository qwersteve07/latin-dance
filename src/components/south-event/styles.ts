// 新增舞會表單共用的按鈕樣式（選取時紅框淡紅底）
export const chipClass = (on: boolean, extra = "") =>
  `min-h-11 rounded-[10px] px-4 text-[15px] outline-none transition focus-visible:ring-2 focus-visible:ring-[#c92a2a]/40 focus-visible:ring-offset-1 ${on
    ? "border-2 border-[#c92a2a] bg-[#fff5f5] font-bold text-[#a61e1e]"
    : "border border-[#ced4da] bg-white text-[#212529] hover:border-[#adb5bd]"} ${extra}`;

export const segClass = (on: boolean) =>
  `flex h-9 items-center rounded-lg px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[#c92a2a]/40 ${on
    ? "bg-white font-bold text-[#212529] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
    : "bg-transparent text-[#495057]"}`;
