export const segClass = (on: boolean) =>
  `flex h-9 items-center rounded-lg px-4 text-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--se-ring)] ${on
    ? "bg-[var(--se-surface)] font-bold text-[var(--se-text)] shadow-[0_1px_3px_rgba(0,0,0,0.12)]"
    : "bg-transparent text-[var(--se-text-2)]"}`;
