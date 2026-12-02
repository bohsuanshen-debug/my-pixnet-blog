import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const CANONICAL_SITE_URL = "https://bhmoviediary.com";

/**
 * 取得正式主網域網址，避免部署環境變數殘留 vercel.app 或 www 子網域導致 SEO 與 AdSense 網域混淆。
 */
export function getSiteUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "");
  if (
    !envUrl ||
    envUrl.includes("vercel.app") ||
    envUrl.includes("www.bhmoviediary.com")
  ) {
    return CANONICAL_SITE_URL;
  }
  return envUrl;
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateString?: string): string {
  if (!dateString) return "";
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return dateString;
    return new Intl.DateTimeFormat("zh-TW", {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(d);
  } catch {
    return dateString;
  }
}

export function estimateReadingTime(blocks: any[]): number {
  let wordCount = 0;
  for (const block of blocks) {
    const type = block.type;
    const richText = block[type]?.rich_text;
    if (Array.isArray(richText)) {
      for (const item of richText) {
        wordCount += (item.plain_text || "").length;
      }
    }
  }
  // 中文一般閱讀速度每分鐘約 300~500 字，取 400 字/分鐘
  return Math.max(1, Math.ceil(wordCount / 400));
}
