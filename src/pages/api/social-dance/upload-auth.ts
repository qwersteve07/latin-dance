import { createHmac, randomUUID } from "crypto";
import { route } from "@/server/http";
import { requireAuth } from "@/server/auth";

/**
 * 圖片上傳簽章：登入的帳號才拿得到，有效 10 分鐘。
 * 瀏覽器帶著簽章直接上傳到 ImageKit，private key 只留在伺服器。
 */
export default route({
    GET: async (req, res) => {
        if (!requireAuth(req, res)) return;
        const { IMAGEKIT_PRIVATE_KEY: privateKey, IMAGEKIT_PUBLIC_KEY: publicKey } = process.env;
        if (!privateKey || !publicKey) {
            res.status(500).json({ error: "伺服器沒有設定 IMAGEKIT_PRIVATE_KEY / IMAGEKIT_PUBLIC_KEY" });
            return;
        }
        const expire = Math.floor(Date.now() / 1000) + 10 * 60;
        const token = randomUUID();
        // ImageKit 的上傳簽章：HMAC-SHA1(token + expire)，key 是 private key
        const signature = createHmac("sha1", privateKey).update(token + expire).digest("hex");
        res.status(200).json({ result: { token, expire, signature, publicKey } });
    },
});
