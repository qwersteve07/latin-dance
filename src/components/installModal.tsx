import Image from "next/image";
import { Button } from "@mantine/core";
import { useTranslation } from "react-i18next";
import DialogFrame, { CancelButton } from "@/components/dialog/DialogFrame";

/** 「加入主畫面」提示：小型確認視窗，手機上也維持置中卡片 */
const InstallModal = ({ opened, onConfirm, onCancel, onClose }: { opened: boolean; onConfirm: () => void; onCancel: () => void; onClose: () => void }) => {
  const { t } = useTranslation("common");

  return (
    <DialogFrame
      opened={opened}
      onClose={onClose}
      size={460}
      fullScreenOnMobile={false}
      title={t("a2hs.title")}
      footer={
        <div className="ml-auto flex items-center gap-3">
          <CancelButton onClick={onCancel}>{t("a2hs.cancel")}</CancelButton>
          <Button size="md" color="var(--se-accent)" onClick={onConfirm}>
            {t("a2hs.confirm")}
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-4">
        <Image src="/icon-150.png" alt="" width={56} height={56} className="shrink-0 rounded-[14px] border border-[var(--se-line)]" />
        <p className="m-0 text-[15px] leading-relaxed text-[var(--se-text-2)]">{t("a2hs.description")}</p>
      </div>
    </DialogFrame>
  );
};

export default InstallModal;
