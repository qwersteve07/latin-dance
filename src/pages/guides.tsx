import { useRouter } from "next/router";
import Title from "@/components/title";
import { NextSeo } from "next-seo";
import { Button } from "@mantine/core";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'
import { useContents } from "@/use/use-contents";
import { useLocalized } from "@/use/use-localized";
import { useContentEditor } from "@/use/use-content-editor";
import { GuideContent } from "@/types/content";
import { guideFields } from "@/const/content-fields";
import ContentEditDrawer from "@/components/ContentEditDrawer";
import AdminButton from "@/components/AdminButton";
import Loading from "@/components/loading";

export default function Guides() {
  const router = useRouter();
  const { t } = useTranslation('common')
  const { tx } = useLocalized()
  const { cityItems: guides, isLoading, error } = useContents('guides')
  const editor = useContentEditor<GuideContent>()

  return (
    <>
      <NextSeo
        title={`${t('title')} | ${t('guides.title')}`}
        description={t('guides.description')}
        openGraph={{
          type: 'website',
          url: 'http://social-dance.tw/guides',
          siteName: `${t('title')} | ${t('guides.title')}`,
          description: t('guides.description'),
        }}
      />
      <ContentEditDrawer collection="guides" fields={guideFields} title="舞會指引" {...editor.drawerProps} />
      <div className="flex justify-between items-center flex-col justify-items-center min-h-screen container mx-auto">
        <div className="w-full">
          <div className="flex justify-between items-center gap-4">
            <Title>{t('guides.page_title')}</Title>
            {editor.canEdit && <AdminButton kind="add" onClick={() => editor.openCreate()} />}
          </div>
          <p className="-mt-4 mb-12 font-bold">Written by Eric Chen / Kiki</p>
          {error && <p className="mb-12">{t('load_data_failed')}</p>}
          {isLoading && <div className="flex justify-center my-12"><Loading /></div>}
          <ul className="list-disc pl-4 mb-12">
            {guides.map(r => (
              <li key={r.id} className="mb-7">
                <div className="text-lg font-bold flex items-center gap-2">
                  {tx(r.title)}
                  {editor.canEdit && <AdminButton onClick={() => editor.openEdit(r)} />}
                </div>
                <div>{tx(r.content).split("\n").map((x, i) => (
                  <p key={i}>
                    {x}
                    <br />
                  </p>
                ))}</div>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
          <Button variant="outline" onClick={() => router.push("/organizers")}>
            {t('check_organizers')}
          </Button>
          <Button variant="outline" onClick={() => router.push("/beginner")}>
            {t('check_beginner')}
          </Button>
          </div>
        </div>
      </div>
    </>
  );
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
