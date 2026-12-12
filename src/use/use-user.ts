import cookieStore from '@/store/cookie';
import { fetcher } from "@/utils/fetcher";
import { useEffect, useState } from "react";
import useSWR from "swr";

export const useUser = () => {
    const { data, isLoading } = useSWR(cookieStore.getAuthToken() ? `/social-dance/me` : '', fetcher);
    const [isLogin, setIsLogin] = useState(false)
    const [userRole, setUserRole] = useState('')

    function isSU(userRole: string) {
        return userRole === 'superUser' || userRole === 'user'
    }

    useEffect(() => {
        if (isLoading) return
        if (data) {
            setIsLogin(true)
            setUserRole(data.result.role)
        }
    }, [isLoading, data])

    // cookie 只有瀏覽器讀得到：掛載前（含 SSR）一律算讀取中，避免 hydration 不一致；
    // 有 token 時，等 /me 回來、角色設定好之前也算讀取中
    const [mounted, setMounted] = useState(false)
    useEffect(() => setMounted(true), [])
    const checking = !mounted || (Boolean(cookieStore.getAuthToken()) && (isLoading || (Boolean(data?.result) && !isLogin)))

    return { isSU, userRole, isLogin, isLoading: checking }
}