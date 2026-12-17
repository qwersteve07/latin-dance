// CSS 順序：Mantine 在前、globals（Tailwind + 專案覆寫）在後，Tailwind class 才能蓋過 Mantine 預設樣式
import "@mantine/core/styles.css";
import "@mantine/dates/styles.css";
import "@/styles/globals.css";
import { ActionIcon, Button, MantineProvider, SegmentedControl, createTheme } from "@mantine/core";
import Layout from "@/components/layout";
import Script from 'next/script';
import type { AppProps } from 'next/app'
import '@/polyfill/object-groupBy'
import { DefaultSeo } from "next-seo";
import { appWithTranslation } from 'next-i18next'
import { CookiesProvider } from 'react-cookie';
import { useRouter } from "next/router";
import { useAppStore } from "@/store/appStore";
import { fetcher } from "@/utils/fetcher";
import useSWR from "swr";
import { useAppState } from "@/store/appState";
import { useEffect } from "react";
import { cityPages, isCityId } from "@/const/cities";
import { contentsKey } from "@/use/use-contents";


function App({ Component, pageProps }: AppProps) {
	const appState = useAppState()
	const router = useRouter()

	const { data } = useSWR('/social-dance/organizers', fetcher, {
		revalidateOnFocus: false,
	})

	useEffect(() => {
		if (data) {
			appState.setOrganizers(data.result)
			appState.setOrganizerLoaded()
		}
	}, [data])

	// 場地清單（活動 / workshop 的地點）。編輯場地後 SWR 快取更新，這裡會跟著同步到 store
	const { data: locationsData } = useSWR(contentsKey('locations'), fetcher, {
		revalidateOnFocus: false,
	})

	useEffect(() => {
		if (Array.isArray(locationsData?.result)) {
			appState.setLocations(locationsData.result)
		}
	}, [locationsData])

	// 城市與網址同步：網址的 ?city= 優先（別人分享的連結），否則用使用者上次選的城市，
	// 並把目前城市寫回依城市顯示內容的頁面網址，方便直接複製分享
	useEffect(() => {
		if (!router.isReady) return

		const { city, ...restQuery } = router.query
		const validCity = isCityId(city) ? city : null
		// 用 getState() 讀即時值：hydration 期間 render 拿到的是初始值 taipei，不是 localStorage 裡存的城市
		const { currentCity: savedCity, setCurrentCity } = useAppStore.getState()

		if (validCity && validCity !== savedCity) {
			setCurrentCity(validCity)
		}

		const wantedCity = cityPages.includes(router.pathname)
			? validCity ?? (isCityId(savedCity) ? savedCity : 'taipei')
			: undefined

		if (city !== wantedCity) {
			router.replace(
				{ pathname: router.pathname, query: wantedCity ? { ...restQuery, city: wantedCity } : restQuery },
				undefined,
				{ shallow: true, scroll: false }
			)
		}
	}, [router.isReady, router.pathname, router.query.city])

	return (
		<>
			<Script
				src={`https://www.googletagmanager.com/gtag/js?id=G-3WRCFDGBML`}
			/>
			<Script id="google-analytics">
				{`
					window.dataLayer = window.dataLayer || [];
					function gtag(){dataLayer.push(arguments);}
					gtag('js', new Date());
					gtag('config', 'G-3WRCFDGBML');
		        `}
			</Script>
			<DefaultSeo
				canonical="https://social-dance.tw"
				additionalMetaTags={
					[
						{
							'name': 'viewport',
							'content': 'user-scalable=no,width=device-width,initial-scale=1,shrink-to-fit=no,minimum-scale=1,maximum-scale=1,viewport-fit=cover'
						},
						{
							name: 'application-name',
							content: 'Taiwan Social Dance Guide'
						}
					]
				}
				additionalLinkTags={[
					{
						rel: 'icon',
						href: '/favicon.png',
					},

					{
						rel: 'apple-touch-icon',
						href: '/icon-150.png',
						sizes: '150x150'
					},
					{
						rel: 'manifest',
						href: '/manifest.json'
					},

				]}
				openGraph={{
					images: [
						{
							url: 'https://social-dance.tw/og.png', width: 1200, height: 630, type: 'image/png'
						}
					]
				}}
			/>
			<MantineProvider theme={theme}>
				<CookiesProvider>
					<Layout>
						<Component {...pageProps} />
					</Layout>
				</CookiesProvider>
			</MantineProvider>
		</>
	);
}

// 按鈕類元件統一用 md 圓角（8px）；Chip 不跟 theme，維持膠囊形
const theme = createTheme({
	primaryColor: 'red',
	components: {
		Button: Button.extend({ defaultProps: { radius: 'md' } }),
		ActionIcon: ActionIcon.extend({ defaultProps: { radius: 'md' } }),
		SegmentedControl: SegmentedControl.extend({ defaultProps: { radius: 'md' } }),
	},
});

export default appWithTranslation(App)