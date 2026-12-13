import { SegmentedControl } from "@mantine/core";

/**
 * 分段切換（從範本／全新、時段、城市…），Mantine SegmentedControl 套用 --se-* 配色（見 globals.css 的 .se-seg）。
 * tone="dark" 用在本身已有淺灰底的區塊裡，外框底色再深一階。
 */
export default function SegmentSwitch<T extends string>({ value, onChange, data, tone = "light" }: {
  value: T | "";
  onChange: (value: T) => void;
  data: { value: T; label: string }[];
  tone?: "light" | "dark";
}) {
  return (
    <SegmentedControl
      className="se-seg self-start"
      size="md"
      radius="md"
      value={value}
      onChange={(v) => onChange(v as T)}
      data={data}
      styles={{ root: { backgroundColor: tone === "light" ? "var(--se-muted)" : "var(--se-muted-2)" } }}
    />
  );
}
