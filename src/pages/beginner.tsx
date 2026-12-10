import OuterLink from "@/components/outerLink";
import PlatformIcon from "@/components/platformIcon";
import Title from "@/components/title";
import Loading from "@/components/loading";
import ContentEditDrawer from "@/components/ContentEditDrawer";
import AdminButton from "@/components/AdminButton";
import { articleCategoryFields, articleFields } from "@/const/content-fields";
import { ArticleCategoryContent, ArticleContent } from "@/types/content";
import { useContents } from "@/use/use-contents";
import { useContentEditor } from "@/use/use-content-editor";
import { useLocalized } from "@/use/use-localized";
import { useTranslation } from "next-i18next";
import { serverSideTranslations } from "next-i18next/serverSideTranslations";
import { NextSeo } from "next-seo";

export default function Beginner() {
    const { t } = useTranslation('common')
    const { tx } = useLocalized()
    const categories = useContents('article-categories')
    const articles = useContents('articles')
    const categoryEditor = useContentEditor<ArticleCategoryContent>()
    const articleEditor = useContentEditor<ArticleContent>()
    const canEdit = categoryEditor.canEdit

    const isLoading = categories.isLoading || articles.isLoading

    return (
        <>
            <NextSeo
                title={`${t('title')} | ${t('beginner.title')}`}
                description={t('beginner.description')}
                openGraph={{
                    type: 'website',
                    url: 'http://social-dance.tw/beginner',
                    siteName: `${t('title')} | ${t('beginner.title')}`,
                    description: t('beginner.description'),
                }}
            />
            <ContentEditDrawer collection="article-categories" fields={articleCategoryFields} title="文章分類" {...categoryEditor.drawerProps} />
            {/* 分類選單要列出全部分類（不分地區），才能把文章放進其他地區的分類 */}
            <ContentEditDrawer collection="articles" fields={articleFields(categories.items)} title="文章" {...articleEditor.drawerProps} />
            <div className="flex justify-between items-center gap-4">
                <Title>{t('beginner.page_title')}</Title>
                {canEdit && <AdminButton kind="add" onClick={() => categoryEditor.openCreate()}>新增分類</AdminButton>}
            </div>
            <p className="-mt-4 mb-12">{t('beginner.description')}</p>
            {(categories.error || articles.error) && <p>{t('load_data_failed')}</p>}
            {isLoading && <div className="flex justify-center my-12"><Loading /></div>}
            {categories.cityItems.map(category => {
                const categoryArticles = articles.cityItems.filter(a => a.categoryId === category.id)
                return (
                    <section key={category.id} className="mb-16">
                        <h3 className="text-2xl font-bold mb-5 border-b border-gray-300 pb-4 flex items-center gap-2">
                            {tx(category.name)}
                            {canEdit && <AdminButton onClick={() => categoryEditor.openEdit(category)} />}
                            {canEdit && <AdminButton kind="add" onClick={() => articleEditor.openCreate({ categoryId: category.id })}>新增文章</AdminButton>}
                        </h3>
                        {categoryArticles.length === 0 ? (
                            <p className="text-gray-500">{t('beginner.coming_soon')}</p>
                        ) : (
                            <ul className="flex flex-col gap-3">
                                {categoryArticles.map(article => (
                                    <li key={article.id} className="flex items-start gap-2">
                                        <PlatformIcon platform={article.platform} className="shrink-0 mt-1" />
                                        <div>
                                            <OuterLink href={article.link}>{tx(article.title)}</OuterLink>
                                        </div>
                                        {article.recommended && <div>👍👍</div>}
                                        {canEdit && <AdminButton onClick={() => articleEditor.openEdit(article)} />}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                )
            })}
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
