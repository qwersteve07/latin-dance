// 呼叫網站的 /api/social-dance/*。用環境變數的帳密登入，401 時用 refresh token 換新，失敗再重新登入。
// 權限跟網站一樣由 API 判斷：admin（superUser / user）可以寫全部，主辦方帳號只能寫自己的活動 / 模板。

type Tokens = { accessToken: string; refreshToken: string };

export class ApiError extends Error {
    constructor(message: string, readonly status: number) {
        super(message);
    }
}

export class ApiClient {
    private tokens?: Tokens;
    private loggingIn?: Promise<void>;

    constructor(
        private readonly baseUrl: string,
        private readonly username?: string,
        private readonly password?: string,
    ) {}

    get hasCredentials() {
        return Boolean(this.username && this.password);
    }

    private url(path: string) {
        return `${this.baseUrl.replace(/\/$/, "")}/social-dance${path}`;
    }

    private async send(path: string, init: RequestInit = {}, token?: string) {
        const res = await fetch(this.url(path), {
            ...init,
            headers: {
                "Content-Type": "application/json",
                ...(token && { Authorization: `Bearer ${token}` }),
                ...init.headers,
            },
        });
        const text = await res.text();
        let body: any;
        try {
            body = text ? JSON.parse(text) : {};
        } catch {
            throw new ApiError(`API 回傳的不是 JSON（HTTP ${res.status}）：${text.slice(0, 200)}`, res.status);
        }
        return { status: res.status, body };
    }

    private async login() {
        if (!this.hasCredentials) {
            throw new ApiError("沒有設定 LATIN_DANCE_USERNAME / LATIN_DANCE_PASSWORD，無法執行需要登入的操作", 401);
        }
        const { status, body } = await this.send("/login", {
            method: "POST",
            body: JSON.stringify({ username: this.username, password: this.password }),
        });
        if (status !== 200 || !body?.data?.accessToken) {
            throw new ApiError(`登入失敗：${body?.error || `HTTP ${status}`}`, status);
        }
        this.tokens = body.data;
    }

    /** refresh token 只能用一次，換到新的就覆蓋；換不到就重新登入 */
    private async renew() {
        if (this.tokens?.refreshToken) {
            const { status, body } = await this.send("/refresh", {
                method: "POST",
                body: JSON.stringify({ refreshToken: this.tokens.refreshToken }),
            });
            if (status === 200 && body?.data?.accessToken) {
                this.tokens = body.data;
                return;
            }
        }
        await this.login();
    }

    /** 同時有多個請求要登入時只登入一次 */
    private ensure(fn: () => Promise<void>) {
        this.loggingIn ??= fn().finally(() => {
            this.loggingIn = undefined;
        });
        return this.loggingIn;
    }

    /** 不需要登入的讀取 */
    async get<T = any>(path: string): Promise<T> {
        const { status, body } = await this.send(path);
        if (status >= 400 || body?.error) throw new ApiError(body?.error || `HTTP ${status}`, status);
        return body.result as T;
    }

    /** 需要登入的請求，回傳整個 JSON body（{ result, ... }） */
    async authed(path: string, init: RequestInit): Promise<any> {
        if (!this.tokens) await this.ensure(() => this.login());
        let res = await this.send(path, init, this.tokens!.accessToken);
        if (res.status === 401) {
            await this.ensure(() => this.renew());
            res = await this.send(path, init, this.tokens!.accessToken);
        }
        if (res.status >= 400 || res.body?.error) {
            const message = res.body?.error || `HTTP ${res.status}`;
            // 內容（場地、workshop）的寫入權限只回 "Forbidden"，補上原因
            throw new ApiError(
                res.status === 403 && message === "Forbidden" ? "沒有權限：這個操作需要 admin 帳號（superUser / user）" : message,
                res.status,
            );
        }
        return res.body;
    }

    /** 目前登入的帳號（id / username / role） */
    async me(): Promise<{ id: number; username: string; role: string }> {
        const { result } = await this.authed("/me", { method: "GET" });
        return { id: result.id, username: result.username, role: result.role };
    }
}
