/** @type {import('next').NextConfig} */
// STATIC_EXPORT=1 時產出純靜態站（out/），供 Cloudflare Pages 等靜態託管使用。
// 本站全部頁面皆為 SSG、無 API route，靜態匯出與 Vercel 部署內容一致。
// 不設為預設值，以免影響既有 Vercel 部署流程。
const nextConfig = {
  reactStrictMode: true,
  ...(process.env.STATIC_EXPORT === "1"
    ? { output: "export", images: { unoptimized: true } }
    : {}),
};

module.exports = nextConfig;
