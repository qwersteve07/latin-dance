import OuterLink from "@/components/outerLink";
import Title from "@/components/title";
import Loading from "@/components/loading";
import ContentEditDialog from "@/components/ContentEditDialog";
import AdminButton from "@/components/AdminButton";
import { otherFields } from "@/const/content-fields";
import { OtherContent, OtherGroup } from "@/types/content";
import { useContents } from "@/use/use-contents";
import { useContentEditor } from "@/use/use-content-editor";
import { useLocalized } from "@/use/use-localized";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { NextSeo } from 'next-seo';

export default function Others() {
    const { t } = useTranslation('common')
    const { tx } = useLocalized()
    const { cityItems, isLoading, error } = useContents('others')
    const editor = useContentEditor<OtherContent>()

    const renderGroup = (group: OtherGroup) => {
        const items = cityItems.filter(item => item.group === group)
        return (
            <>
                {items.length === 0 && <p className="text-gray-500">{t('others.empty')}</p>}
                <ul className="list-disc pl-4 flex flex-col gap-3">
                    {items.map(item => (
                        <li key={item.id}>
                            <span className="inline-flex items-center gap-2">
                                <OuterLink href={item.link}>{tx(item.name)}</OuterLink>
                                {editor.canEdit && <AdminButton onClick={() => editor.openEdit(item)} />}
                            </span>
                        </li>
                    ))}
                </ul>
            </>
        )
    }

    const groupTitle = (label: string, group: OtherGroup) => (
        <span className="flex items-center gap-2">
            {label}
            {editor.canEdit && <AdminButton kind="add" onClick={() => editor.openCreate({ group })} />}
        </span>
    )

    return (
        <>
            <NextSeo
                title={`${t('title')} | ${t('others.title')}`}
                description={t('others.description')}
                openGraph={{
                    type: 'website',
                    url: 'https://social-dance.tw/others',
                    siteName: `${t('title')} | ${t('others.title')}`,
                    description: t('others.description'),
                }}
            />
            <ContentEditDialog collection="others" fields={otherFields} title="其他資訊" {...editor.drawerProps} />
            <Title>{t('others.page_title')}</Title>
            {error && <p className="mb-8">{t('load_data_failed')}</p>}
            {isLoading && <div className="flex justify-center my-12"><Loading /></div>}
            <h3 className="text-2xl font-bold mb-5 border-b border-gray-300 pb-4">{t('others.rental.title')}</h3>
            <div className="grid grid-cols-2 max-md:grid-cols-1 gap-10 mb-16">
                <section>
                    <h4 className="text-xl font-bold mb-5">{groupTitle(t('others.rental.paid'), 'rental-paid')}</h4>
                    {renderGroup('rental-paid')}
                </section>
                <section>
                    <h4 className="text-xl font-bold mb-5">{groupTitle(t('others.rental.free'), 'rental-free')}</h4>
                    {renderGroup('rental-free')}
                </section>
            </div>
            <h3 className="text-2xl font-bold mb-5 border-b border-gray-300 pb-4">{groupTitle(t('others.shoes.title'), 'shoes')}</h3>
            <div className="grid grid-cols-2 max-md:grid-cols-1 gap-10 mb-16">
                <section>{renderGroup('shoes')}</section>
            </div>
        </>
    )
}

export async function getServerSideProps({ locale }: { locale: any }) {
    return {
        props: {
            ...(await serverSideTranslations(locale, [
                'common',
            ])),
        },
    }
}
