import { Button, ButtonProps, ElementProps } from "@mantine/core";

type Props = ButtonProps & ElementProps<"button", keyof ButtonProps> & { on: boolean };

const onVars = {
  "--button-bg": "var(--se-accent-soft)",
  "--button-hover": "var(--se-accent-soft)",
  "--button-color": "var(--se-accent-strong)",
  "--button-hover-color": "var(--se-accent-strong)",
  "--button-bd": "2px solid var(--se-accent)",
};

const offVars = {
  "--button-bg": "var(--se-surface)",
  "--button-hover": "var(--se-subtle)",
  "--button-color": "var(--se-text)",
  "--button-hover-color": "var(--se-text)",
  "--button-bd": "1px solid var(--se-line-strong)",
};

/** 可選取的選項鈕（舞種、時間、類型…）：選中是淡紅底 + 紅框粗體，配色跟著 --se-* 走 */
export default function ChipButton({ on, ...props }: Props) {
  return (
    <Button
      type="button"
      size="md"
      radius="md"
      variant="default"
      fw={on ? 700 : 400}
      aria-pressed={on}
      vars={() => ({ root: on ? onVars : offVars })}
      {...props}
    />
  );
}
