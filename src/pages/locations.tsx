// 場地管理已經移到「權限管理」的分頁，舊網址導過去
export default function Locations() {
    return null;
}

export async function getServerSideProps({ locale, defaultLocale }: { locale?: string; defaultLocale?: string }) {
    const prefix = locale && locale !== defaultLocale ? `/${locale}` : "";
    return { redirect: { destination: `${prefix}/admin?tab=locations`, permanent: false } };
}
