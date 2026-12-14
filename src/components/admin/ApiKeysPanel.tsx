import { useState } from "react";
import useSWR from "swr";
import dayjs from "dayjs";
import { Badge, Button, CopyButton, Table, TextInput } from "@mantine/core";
import DialogFrame, { CancelButton, DeleteButton, FooterActions, FooterStatus, Hint, Label, hintBelow } from "@/components/dialog/DialogFrame";
import Loading from "@/components/loading";
import AdminButton from "@/components/AdminButton";
import { fetcher } from "@/utils/fetcher";

type ApiKey = {
    id: string;
    name: string;
    prefix: string;
    username: string;
    createdAt: string;
    lastUsedAt: string | null;
    revokedAt: string | null;
};

const KEYS_URL = "/social-dance/api-keys";
const formatTime = (value: string) => dayjs(value).format("YYYY/MM/DD HH:mm");

async function request(url: string, options: RequestInit) {
    const result = await fetcher(url, options);
    if (!result || result.error) throw new Error(result?.error || "操作失敗");
    return result.result;
}

/** 權限管理 › MCP 金鑰：讓 Claude 等 AI 工具用金鑰連線，不用給帳號密碼 */
export default function ApiKeysPanel() {
    const { data, error, isLoading, mutate } = useSWR(KEYS_URL, fetcher);
    const [creating, setCreating] = useState(false);
    const [revoking, setRevoking] = useState<ApiKey | null>(null);
    const keys: ApiKey[] = data?.result || [];

    return (
        <>
            <CreateKeyDialog opened={creating} onClose={() => setCreating(false)} onCreated={() => mutate()} />
            <RevokeDialog item={revoking} onClose={() => setRevoking(null)} onRevoked={() => mutate()} />
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-gray-500">用 Claude 等 AI 工具管理活動時，用金鑰連線。每台裝置建立一把，不用時撤銷。</p>
                <AdminButton kind="add" onClick={() => setCreating(true)}>新增金鑰</AdminButton>
            </div>
            {(error || data?.error) && <p>資料讀取失敗{data?.error ? `：${data.error}` : ""}</p>}
            {isLoading && <div className="flex justify-center my-12"><Loading /></div>}
            {!isLoading && data?.result && keys.length === 0 && <p className="mb-12 text-gray-500">還沒有金鑰</p>}
            {keys.length > 0 && (
                <Table.ScrollContainer minWidth={560} className="mb-12">
                    <Table highlightOnHover verticalSpacing="sm">
                        <Table.Thead>
                            <Table.Tr>
                                <Table.Th>名稱</Table.Th>
                                <Table.Th>帳號</Table.Th>
                                <Table.Th>最後使用</Table.Th>
                                <Table.Th className="w-20" />
                            </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                            {keys.map(k => (
                                <Table.Tr key={k.id} className={k.revokedAt ? "opacity-50" : ""}>
                                    <Table.Td>
                                        <span className="font-medium">{k.name}</span>
                                        <span className="ml-2 text-xs text-gray-500">{k.prefix}…</span>
                                    </Table.Td>
                                    <Table.Td>{k.username}</Table.Td>
                                    <Table.Td>{k.lastUsedAt ? formatTime(k.lastUsedAt) : "還沒用過"}</Table.Td>
                                    <Table.Td className="text-right">
                                        {k.revokedAt
                                            ? <Badge color="gray" variant="light">已撤銷</Badge>
                                            : <Button size="compact-xs" variant="light" color="red" onClick={() => setRevoking(k)}>撤銷</Button>}
                                    </Table.Td>
                                </Table.Tr>
                            ))}
                        </Table.Tbody>
                    </Table>
                </Table.ScrollContainer>
            )}
        </>
    );
}

function CreateKeyDialog({ opened, onClose, onCreated }: { opened: boolean; onClose: () => void; onCreated: () => void }) {
    const [name, setName] = useState("");
    const [created, setCreated] = useState("");
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");

    // 完整金鑰只留在這個視窗，關閉就清掉
    const close = () => {
        setName("");
        setCreated("");
        setMessage("");
        onClose();
    };

    const handleCreate = async () => {
        if (!name.trim()) return setMessage("請填金鑰名稱");
        setSaving(true);
        setMessage("");
        try {
            const result = await request(KEYS_URL, { method: "POST", body: JSON.stringify({ name: name.trim() }) });
            setCreated(result.key);
            onCreated();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "建立失敗");
        } finally {
            setSaving(false);
        }
    };

    if (created) {
        const url = `${window.location.origin}/api/mcp`;
        return (
            <DialogFrame opened={opened} onClose={close} size={640} title="金鑰建立好了"
                footer={<><span className="text-sm">關閉後就看不到完整金鑰</span><CancelButton onClick={close}>我存好了</CancelButton></>}>
                <CopyField label="金鑰" value={created} hint="不要傳給別人。外洩時回到這裡撤銷，再建立一把新的。" />
                <CopyField label="MCP 網址" value={url} hint="Claude 網頁版和桌面版：在連接器新增自訂連接器，填這個網址，驗證方式選 Authorization: Bearer 並貼上金鑰。" />
                <CopyField label="Claude Code 指令" hint="在終端機執行一次，這台電腦的所有資料夾都能用。"
                    value={`claude mcp add --transport http latin-dance ${url} --scope user --header "Authorization: Bearer ${created}"`} />
            </DialogFrame>
        );
    }

    const missing = name.trim() ? 0 : 1;
    return (
        <DialogFrame opened={opened} onClose={close} size={560} title="新增金鑰"
            onSubmit={(e) => { e.preventDefault(); handleCreate(); }}
            footer={<FooterActions status={<FooterStatus missing={missing} error={message} />} onClose={close} saving={saving} missing={missing} submitLabel="新增金鑰" />}>
            <TextInput label={<Label required>名稱</Label>} {...hintBelow} description="用來辨認是哪台裝置，例如「我的 MacBook」" size="lg" radius={10}
                maxLength={50} value={name} onChange={e => setName(e.currentTarget.value)} data-autofocus />
            <Hint>金鑰的權限和你的帳號一樣，可以新增、編輯、取消和刪除活動，也能管理場地，但不能登入網站或管理帳號。</Hint>
        </DialogFrame>
    );
}

function CopyField({ label, value, hint }: { label: string; value: string; hint: string }) {
    return (
        <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4">
                <Label>{label}</Label>
                <CopyButton value={value}>
                    {({ copied, copy }) => <Button type="button" size="compact-sm" variant="light" onClick={copy}>{copied ? "已複製" : "複製"}</Button>}
                </CopyButton>
            </div>
            <code className="break-all rounded-[10px] bg-[var(--se-subtle)] px-4 py-3 text-sm">{value}</code>
            <Hint>{hint}</Hint>
        </div>
    );
}

function RevokeDialog({ item, onClose, onRevoked }: { item: ApiKey | null; onClose: () => void; onRevoked: () => void }) {
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");

    const close = () => {
        setMessage("");
        onClose();
    };

    const handleRevoke = async () => {
        if (!item) return;
        setSaving(true);
        try {
            await request(`${KEYS_URL}/${item.id}`, { method: "DELETE" });
            onRevoked();
            close();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "撤銷失敗");
        } finally {
            setSaving(false);
        }
    };

    return (
        <DialogFrame opened={Boolean(item)} onClose={close} size={440} fullScreenOnMobile={false} title="撤銷金鑰"
            footer={<><CancelButton onClick={close} /><DeleteButton confirming loading={saving} onClick={handleRevoke}>撤銷</DeleteButton></>}>
            <p>撤銷「{item?.name}」後，使用這把金鑰的裝置會立刻連不上，而且不能恢復。</p>
            {message && <p className="text-sm text-[var(--se-accent)]">{message}</p>}
        </DialogFrame>
    );
}
