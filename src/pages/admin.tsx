import { useRouter } from "next/router";
import { Tabs } from "@mantine/core";
import { NextSeo } from "next-seo";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import Title from "@/components/title";
import Loading from "@/components/loading";
import UsersPanel from "@/components/admin/UsersPanel";
import LocationsPanel from "@/components/admin/LocationsPanel";
import ApiKeysPanel from "@/components/admin/ApiKeysPanel";
import WorkshopsPanel from "@/components/admin/WorkshopsPanel";
import { useUser } from "@/use/use-user";

const TABS = [
    { value: "users", label: "用戶" },
    { value: "workshops", label: "Workshop" },
    { value: "locations", label: "場地管理" },
    { value: "api-keys", label: "MCP 金鑰" },
] as const;
type Tab = (typeof TABS)[number]["value"];

/** 權限管理：只有管理者可以使用，分頁用 ?tab= 記在網址上 */
export default function Admin() {
    const router = useRouter();
    const { isLogin, isSU, userRole, isLoading } = useUser();
    const tab: Tab = TABS.some(t => t.value === router.query.tab) ? (router.query.tab as Tab) : "users";

    const changeTab = (value: string | null) => {
        if (!value) return;
        router.replace({ pathname: router.pathname, query: { ...router.query, tab: value } }, undefined, { shallow: true });
    };

    return (
        <>
            <NextSeo noindex={true} title="權限管理" />
            <Title>權限管理</Title>
            {isLoading ? (
                <div className="flex justify-center my-12"><Loading /></div>
            ) : !isLogin || !isSU(userRole) ? (
                <p className="mb-12">這個頁面只有管理者可以使用，請先用管理者帳號登入。</p>
            ) : (
                <Tabs value={tab} onChange={changeTab} keepMounted={false}>
                    <Tabs.List className="mb-6">
                        {TABS.map(t => <Tabs.Tab key={t.value} value={t.value}>{t.label}</Tabs.Tab>)}
                    </Tabs.List>
                    <Tabs.Panel value="users"><UsersPanel /></Tabs.Panel>
                    <Tabs.Panel value="workshops"><WorkshopsPanel /></Tabs.Panel>
                    <Tabs.Panel value="locations"><LocationsPanel /></Tabs.Panel>
                    <Tabs.Panel value="api-keys"><ApiKeysPanel /></Tabs.Panel>
                </Tabs>
            )}
        </>
    );
}

export async function getServerSideProps({ locale }: { locale: any }) {
    return {
        props: {
            ...(await serverSideTranslations(locale, ['common'])),
        },
    };
}
