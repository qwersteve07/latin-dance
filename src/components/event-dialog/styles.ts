export const chipClass = (on: boolean, extra = "") =>
  `min-h-11 rounded-[10px] px-4 text-[15px] outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--se-ring)] focus-visible:ring-offset-1 ${on
    ? "border-2 border-[var(--se-accent)] bg-[var(--se-accent-soft)] font-bold text-[var(--se-accent-strong)]"
    : "border border-[var(--se-line-strong)] bg-[var(--se-surface)] text-[var(--se-text)] hover:border-[var(--se-line-dashed)]"} ${extra}`;

export const segClass = (on: boolean) =>
  `flex h-9 items-center rounded-lg px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--se-ring)] ${on
    ? "bg-[var(--se-surface)] font-bold text-[var(--se-text)] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
    : "bg-transparent text-[var(--se-text-2)]"}`;
