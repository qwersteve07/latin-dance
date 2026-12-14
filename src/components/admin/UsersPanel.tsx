import { useMemo, useState } from "react";
import useSWR from "swr";
import DialogFrame, { FooterActions, FooterStatus, Hint, Label, hintBelow } from "@/components/dialog/DialogFrame";
import { Badge, PasswordInput, Select, Table, TextInput } from "@mantine/core";
import Loading from "@/components/loading";
import AdminButton from "@/components/AdminButton";
import { fetcher } from "@/utils/fetcher";
import { useAppState } from "@/store/appState";
import SearchInput from "@/components/admin/SearchInput";

type User = { id: number; username: string; role: string };
type Editing = { mode: "create" } | { mode: "edit"; user: User } | null;

const USERS_KEY = "/social-dance/users";
const ADMIN_ROLES = ["superUser", "user"];
const isAdminRole = (role: string) => ADMIN_ROLES.includes(role);

/** 權限管理 › 用戶：所有登入帳號（含自己），管理者可以新增、改角色、重設密碼、刪除 */
export default function UsersPanel() {
    const { data, error, isLoading, mutate } = useSWR(USERS_KEY, fetcher);
    const { data: me } = useSWR("/social-dance/me", fetcher);
    const myId: number | undefined = me?.result?.id;
    const organizers = useAppState(s => s.organizers);
    const [keyword, setKeyword] = useState("");
    const [editing, setEditing] = useState<Editing>(null);

    const orgName = (id: string) => organizers.find(o => o.id === id)?.name;
    const users: User[] = useMemo(() => {
        const list: User[] = data?.result || [];
        // 管理者在前，其餘依帳號排序
        return [...list].sort((a, b) => Number(isAdminRole(b.role)) - Number(isAdminRole(a.role)) || a.username.localeCompare(b.username));
    }, [data]);

    const needle = keyword.trim().toLowerCase();
    const filtered = needle
        ? users.filter(u => `${u.username} ${u.role} ${orgName(u.role) || ""}`.toLowerCase().includes(needle))
        : users;
    const adminCount = users.filter(u => isAdminRole(u.role)).length;

    const roleOptions = useMemo(() => [
        { group: "管理者（可以管理全部內容）", items: ADMIN_ROLES.map(r => ({ value: r, label: `管理者（${r}）` })) },
        { group: "主辦單位（只能管理自己的活動、模板與主辦方資料）", items: organizers.map(o => ({ value: o.id, label: `${o.name}（${o.id}）` })) },
    ], [organizers]);

    return (
        <>
            <UserModal editing={editing} myId={myId} roleOptions={roleOptions} onClose={() => setEditing(null)} onSaved={() => mutate()} />
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-sm text-gray-500">共 {users.length} 個帳號，其中 {adminCount} 個管理者。主辦單位帳號只能管理自己的活動、模板與主辦方資料。</p>
                <AdminButton kind="add" onClick={() => setEditing({ mode: "create" })}>新增用戶</AdminButton>
            </div>
            <SearchInput placeholder="搜尋帳號或主辦單位" value={keyword} onChange={setKeyword} />
            {(error || data?.error) && <p>資料讀取失敗{data?.error ? `：${data.error}` : ""}</p>}
            {isLoading && <div className="flex justify-center my-12"><Loading /></div>}
            {!isLoading && filtered.length > 0 && (
                <Table highlightOnHover verticalSpacing="sm" className="mb-12">
                    <Table.Thead>
                        <Table.Tr>
                            <Table.Th>帳號</Table.Th>
                            <Table.Th>角色</Table.Th>
                            <Table.Th className="w-20" />
                        </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                        {filtered.map(u => (
                            <Table.Tr key={u.id}>
                                <Table.Td>
                                    <span className="font-medium">{u.username}</span>
                                    {u.id === myId && <Badge ml="xs" size="sm" variant="light">你</Badge>}
                                </Table.Td>
                                <Table.Td>
                                    {isAdminRole(u.role) ? (
                                        <Badge color="red" variant="light">管理者</Badge>
                                    ) : (
                                        <span>
                                            {orgName(u.role) || <span className="text-orange-600">找不到主辦單位</span>}
                                            <span className="ml-2 text-xs text-gray-500">{u.role}</span>
                                        </span>
                                    )}
                                </Table.Td>
                                <Table.Td className="text-right">
                                    <AdminButton onClick={() => setEditing({ mode: "edit", user: u })} />
                                </Table.Td>
                            </Table.Tr>
                        ))}
                    </Table.Tbody>
                </Table>
            )}
            {!isLoading && users.length > 0 && filtered.length === 0 && <p className="text-gray-500">找不到「{keyword}」</p>}
        </>
    );
}

function UserModal({ editing, myId, roleOptions, onClose, onSaved }: {
    editing: Editing;
    myId?: number;
    roleOptions: { group: string; items: { value: string; label: string }[] }[];
    onClose: () => void;
    onSaved: () => void;
}) {
    const isEdit = editing?.mode === "edit";
    const user = isEdit ? editing.user : undefined;
    const isSelf = Boolean(user && user.id === myId);
    // 以 editing 物件當 key 重設表單
    const [formKey, setFormKey] = useState<Editing>(null);
    const [username, setUsername] = useState("");
    const [role, setRole] = useState<string | null>(null);
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [saving, setSaving] = useState(false);

    if (editing !== formKey) {
        setFormKey(editing);
        setUsername(user?.username || "");
        setRole(user?.role || null);
        setPassword("");
        setMessage("");
    }

    // 角色不在選單裡（主辦單位已刪除）時，仍然顯示目前的值
    const options = role && !roleOptions.some(g => g.items.some(i => i.value === role))
        ? [...roleOptions, { group: "目前的角色", items: [{ value: role, label: `${role}（找不到主辦單位）` }] }]
        : roleOptions;

    const request = async (url: string, init: RequestInit) => {
        const result = await fetcher(url, init);
        if (result?.error) throw new Error(result.error);
        return result;
    };

    const handleSave = async () => {
        setMessage("");
        if (!isEdit && (!username.trim() || !password)) return setMessage("請填帳號與密碼");
        if (!role) return setMessage("請選擇角色");
        setSaving(true);
        try {
            if (isEdit && user) {
                const body: Record<string, string> = {};
                if (!isSelf && role !== user.role) body.role = role;
                if (password) body.password = password;
                if (Object.keys(body).length === 0) return onClose();
                await request(`${USERS_KEY}/${user.id}`, { method: "PUT", body: JSON.stringify(body) });
            } else {
                await request(USERS_KEY, { method: "POST", body: JSON.stringify({ username: username.trim(), password, role }) });
            }
            onSaved();
            onClose();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "儲存失敗");
        } finally {
            setSaving(false);
        }
    };

    // 必填：新增要帳號、密碼、角色；編輯只要角色
    const missing = [!isEdit && !username.trim(), !isEdit && !password, !role].filter(Boolean).length;

    const handleDelete = async () => {
        if (!user) return;
        setSaving(true);
        try {
            await request(`${USERS_KEY}/${user.id}`, { method: "DELETE" });
            onSaved();
            onClose();
        } catch (e) {
            setMessage(e instanceof Error ? e.message : "刪除失敗");
        } finally {
            setSaving(false);
        }
    };

    return (
        <DialogFrame
            opened={Boolean(editing)}
            onClose={onClose}
            size={560}
            title={isEdit ? `編輯用戶：${user?.username}` : "新增用戶"}
            onSubmit={(e) => { e.preventDefault(); handleSave(); }}
            footer={
                <FooterActions
                    status={<FooterStatus missing={missing} error={message} />}
                    onClose={onClose}
                    onDelete={isEdit && !isSelf ? handleDelete : undefined}
                    deleteHint={`刪除後「${user?.username}」就不能再登入。再按一次確定刪除。`}
                    saving={saving}
                    missing={missing}
                    submitLabel={isEdit ? "儲存" : "新增用戶"}
                />
            }
        >
            <TextInput label={<Label required={!isEdit}>帳號</Label>} {...hintBelow} size="md" radius={10}
                description={isEdit ? "帳號建立後不能修改" : "英數與 . _ -，2～50 個字元"}
                value={username} onChange={e => setUsername(e.currentTarget.value)} disabled={isEdit} />
            <Select label={<Label required>角色</Label>} {...hintBelow} size="md" radius={10} searchable data={options} value={role} onChange={setRole} disabled={isSelf}
                description={isSelf ? "不能修改自己的角色" : "主辦單位帳號只能管理自己的活動、模板與主辦方資料"}
                comboboxProps={{ zIndex: 1000, classNames: { dropdown: "event-dialog-pop" } }} nothingFoundMessage="找不到主辦單位" />
            <PasswordInput label={<Label required={!isEdit}>{isEdit ? "重設密碼" : "密碼"}</Label>} {...hintBelow} size="md" radius={10}
                value={password} onChange={e => setPassword(e.currentTarget.value)}
                description={isEdit ? "留空表示不變更；至少 8 個字元" : "至少 8 個字元"} autoComplete="new-password" />
            {isEdit && <Hint>角色變更與刪除會在對方下次換發登入憑證時生效（最長 1 天）。{isSelf && "不能刪除自己的帳號。"}</Hint>}
        </DialogFrame>
    );
}
