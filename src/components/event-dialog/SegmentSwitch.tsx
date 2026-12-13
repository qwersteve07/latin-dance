import { SegmentedControl } from "@mantine/core";
import { ReactNode } from "react";

/**
 * 分段切換（從範本／全新、時段、城市…），Mantine SegmentedControl 套用 --se-* 配色（見 globals.css 的 .se-seg）。
 * tone="dark" 用在本身已有淺灰底的區塊裡，外框底色再深一階。
 * fullWidth 撐滿整列、平均分配，左右 padding 收窄，給選項多但空間窄的地方用（如下拉清單的地區）。
 */
export default function SegmentSwitch<T extends string>({ value, onChange, data, tone = "light", size = "md", fullWidth = false }: {
  value: T | "";
  onChange: (value: T) => void;
  data: { value: T; label: ReactNode }[];
  tone?: "light" | "dark";
  size?: "sm" | "md";
  fullWidth?: boolean;
}) {
  return (
    <SegmentedControl
      className={fullWidth ? "se-seg" : "se-seg self-start"}
      size={size}
      radius="md"
      fullWidth={fullWidth}
      value={value}
      onChange={(v) => onChange(v as T)}
      data={data}
      vars={fullWidth ? () => ({ root: { "--sc-padding": size === "sm" ? "5px 4px" : "7px 6px" } }) : undefined}
      styles={{ root: { backgroundColor: tone === "light" ? "var(--se-muted)" : "var(--se-muted-2)" } }}
    />
  );
}
