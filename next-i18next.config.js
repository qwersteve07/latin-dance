const path = require("path");

/** @type {import('next-i18next').UserConfig} */
module.exports = {
  i18n: {
    defaultLocale: "tw",
    locales: ["tw", "en"],
    localeDetection: false,
  },
  // 伺服器端用絕對路徑讀翻譯檔。Vercel 的 serverless function 只會打包程式用到的檔案，
  // 搭配 next.config.ts 的 outputFileTracingIncludes 把 public/locales 一起帶進去，否則頁面會顯示翻譯 key
  localePath: typeof window === "undefined" ? path.resolve("./public/locales") : "/locales",
};
