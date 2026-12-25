import { ImageResponse } from "next/og";
import { getPostBySlug } from "@/lib/notion";

// 文章連結預覽圖：固定輸出 1200×630，避免 Meta 爬蟲因封面原圖太小
// （部分 ibb.co 封面僅 264×378）而 fallback 到站台預設圖。
export const runtime = "nodejs";
export const revalidate = 3600;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "影視戴爾瑞 文章封面";

async function loadCjkFont(text: string): Promise<ArrayBuffer | null> {
  try {
    const cssUrl = `https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@700&text=${encodeURIComponent(
      text
    )}`;
    const css = await (
      await fetch(cssUrl, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
        },
      })
    ).text();
    const fontUrl = css.match(/url\((https:[^)]+)\)/)?.[1];
    if (!fontUrl) return null;
    const res = await fetch(fontUrl);
    if (!res.ok) return null;
    return await res.arrayBuffer();
  } catch {
    return null;
  }
}

export default async function OpenGraphImage({
  params,
}: {
  params: { slug: string };
}) {
  const post = await getPostBySlug(params.slug).catch(() => null);
  const title = post?.title || "影視戴爾瑞";
  const cover = post?.coverImage || null;
  const fontData = await loadCjkFont(`${title}影視戴爾瑞 bhmoviediary.com`);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          backgroundColor: "#7d8f6a",
          padding: "48px 64px",
          gap: "56px",
        }}
      >
        {cover ? (
          // 海報完整 contain 顯示，不裁切任何字
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            width={380}
            height={534}
            style={{
              objectFit: "contain",
              borderRadius: "16px",
              boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
            }}
          />
        ) : null}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            color: "#fdfbf5",
          }}
        >
          <div
            style={{
              fontSize: 56,
              fontWeight: 700,
              lineHeight: 1.35,
              display: "flex",
            }}
          >
            {title}
          </div>
          <div
            style={{
              marginTop: "40px",
              fontSize: 30,
              color: "#e8e4d4",
              display: "flex",
            }}
          >
            影視戴爾瑞 bhmoviediary.com
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: fontData
        ? [{ name: "Noto Sans TC", data: fontData, weight: 700 as const }]
        : undefined,
    }
  );
}
