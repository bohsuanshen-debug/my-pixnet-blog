/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    // 2026-12-21: Vercel Hobby 圖片轉換額度已用完（5,000/5,000），
    // 暫時停用最佳化讓新圖直接載原圖，避免 402 破圖；額度重置後移除此行。
    unoptimized: true,
    formats: ['image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.ibb.co', // ImgBB 圖床
      },
      {
        protocol: 'https',
        hostname: 'prod-files-secure.s3.us-west-2.amazonaws.com', // Notion 官方 S3 上傳圖片
      },
      {
        protocol: 'https',
        hostname: 's3.us-west-2.amazonaws.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com', // Notion 內建 Unsplash
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com', // Cloudinary 圖床
      },
      {
        protocol: 'https',
        hostname: 'i.imgur.com', // Imgur 圖床
      },
      {
        protocol: 'https',
        hostname: 'pic.pimg.tw', // 痞客邦原圖
      },
      {
        protocol: 'https',
        hostname: '**.pixnet.net',
      },
      {
        protocol: 'https',
        hostname: 'upload.wikimedia.org',
      },
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: 'www.panavision.com',
      },
      {
        protocol: 'https',
        hostname: 'mickeyvisit.com', // VisionQuest 海報
      },
      {
        protocol: 'https',
        hostname: 'd23.com', // D23 劇照
      },
      {
        protocol: 'https',
        hostname: 'tvseriesfinale.com', // Netflix 官方劇照（媒體新聞稿）
      },
      {
        protocol: 'https',
        hostname: 'www.slashfilm.com', // Marvel 官方海報/劇照（媒體稿件）
      },
      {
        protocol: 'https',
        hostname: 'thewaltdisneycompany.com', // Disney 官方新聞稿海報
      },
      {
        protocol: 'https',
        hostname: 'static1.srcdn.com', // Screen Rant 媒體劇照（無浮水印）
      },
      {
        protocol: 'https',
        hostname: 'www.fwweekly.com', // Fort Worth Weekly 媒體劇照（無浮水印）
      },
      {
        protocol: 'https',
        hostname: 'www.fanbolt.com', // Warner Bros. 官方劇照（媒體稿件，無浮水印）
      },
      {
        protocol: 'https',
        hostname: 'www.wearemoviegeeks.com', // Open Road Films 官方劇照（媒體稿件，無浮水印）
      },
      {
        protocol: 'https',
        hostname: 'wp-shoot.s3.amazonaws.com', // Open Road Films 官方劇照（媒體稿件，無浮水印）
      },
      {
        protocol: 'https',
        hostname: 'lumiere-a.akamaihd.net', // Disney 官方海報/劇照
      },
    ],
  },
  async redirects() {
    return [
      {
        // 2026-12-30: 舊痞客邦數字 slug 死連結（文章庫無此篇，GSC 404），永久轉址首頁
        source: '/posts/12226372696',
        destination: '/',
        permanent: true,
      },
      {
        // 2026-12-30: 同上，舊痞客邦數字 slug 死連結（GSC 已發現清單，實測 404）
        source: '/posts/12226295328',
        destination: '/',
        permanent: true,
      },
      {
        source: '/posts/12226292313',
        destination: '/',
        permanent: true,
      },
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.bhmoviediary.com' }],
        destination: 'https://bhmoviediary.com/:path*',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: '(?<host>.*\\.vercel\\.app)' }],
        headers: [
          {
            key: 'X-Robots-Tag',
            value: 'noindex, nofollow',
          },
        ],
      },
    ];
  },
};

export default nextConfig;