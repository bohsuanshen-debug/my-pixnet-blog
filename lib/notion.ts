import { Client } from "@notionhq/client";
import { cache } from "react";

export const notion = new Client({
  auth: process.env.NOTION_TOKEN,
  timeoutMs: 8000, // 單次請求 8 秒超時保護，避免卡死觸發 Vercel 504
});

export const DATABASE_ID = process.env.NOTION_DATABASE_ID || "";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  date: string;
  notionDate?: string; // Notion Date 欄位原值（無 fallback），相關推薦第 1 格排序用
  lastEditedTime?: string; // Notion 頁面 last_edited_time，sitemap lastmod 用
  category: string;
  tags: string[];
  manualRecommendations?: string[];
  originalUrl?: string;
  coverImage?: string;
  excerpt?: string;
  watchScore?: number;     // 超主觀評分 (滿分 100)
  recommendScore?: number; // 爆米花指數 (滿分 10)
  releaseYear?: string;    // 上映年份 (4 位數)
}

export interface NotionRichText {
  type: string;
  plain_text: string;
  text?: {
    content: string;
    link?: { url: string } | null;
  };
  annotations?: {
    bold: boolean;
    italic: boolean;
    strikethrough: boolean;
    underline: boolean;
    code: boolean;
    color: string;
  };
  href?: string | null;
}

export interface NotionBlock {
  id: string;
  type: string;
  has_children: boolean;
  [key: string]: any;
}

export function extractSlug(page: any): string {
  const origUrl = page.properties?.["Original URL"]?.url || "";
  const match = origUrl.match(/\/blog\/posts?\/(\d+)/);
  if (match && match[1]) {
    return match[1];
  }
  return page.id.replace(/-/g, "");
}

function parseNumericProperty(prop: any): number | undefined {
  if (!prop) return undefined;
  if (prop.type === "number" && typeof prop.number === "number") {
    return prop.number;
  }
  if (prop.type === "rich_text") {
    const raw = prop.rich_text?.[0]?.plain_text || "";
    const match = raw.match(/(\d+(?:\.\d+)?)/);
    if (match) return parseFloat(match[1]);
  }
  if (prop.type === "select" && prop.select?.name) {
    const match = prop.select.name.match(/(\d+(?:\.\d+)?)/);
    if (match) return parseFloat(match[1]);
  }
  return undefined;
}

function parseYearProperty(prop: any): string | undefined {
  if (!prop) return undefined;
  if (prop.type === "number" && typeof prop.number === "number") {
    const str = String(Math.floor(prop.number));
    return /^(?:19|20)\d{2}$/.test(str) ? str : undefined;
  }
  if (prop.type === "rich_text") {
    const raw = prop.rich_text?.[0]?.plain_text || "";
    const match = raw.match(/(?:19|20)\d{2}/);
    return match ? match[0] : undefined;
  }
  if (prop.type === "select" && prop.select?.name) {
    const match = prop.select.name.match(/(?:19|20)\d{2}/);
    return match ? match[0] : undefined;
  }
  return undefined;
}

function parseManualRecommendations(props: Record<string, any>, tags: string[]): string[] {
  const targets: string[] = [];

  const candidateKeys = ["推薦文章", "相關文章", "手動推薦", "精選推薦", "Recommended", "Related"];
  for (const key of candidateKeys) {
    const prop = props[key];
    if (!prop) continue;

    if (prop.type === "rich_text" && Array.isArray(prop.rich_text)) {
      const combined = prop.rich_text.map((t: any) => t?.plain_text || "").join("");
      combined
        .split(/[,，、\n|]+/)
        .map((s: string) => s.trim())
        .filter(Boolean)
        .forEach((item: string) => targets.push(item));
    } else if (prop.type === "multi_select" && Array.isArray(prop.multi_select)) {
      prop.multi_select.forEach((item: any) => {
        if (item?.name) targets.push(String(item.name).trim());
      });
    } else if (prop.type === "select" && prop.select?.name) {
      targets.push(String(prop.select.name).trim());
    } else if (prop.type === "relation" && Array.isArray(prop.relation)) {
      prop.relation.forEach((rel: any) => {
        if (rel?.id) targets.push(String(rel.id).replace(/-/g, ""));
      });
    }
  }

  // 若 Tags 內有「推薦:xxx」或「推:xxx」格式標記也一併納入
  for (const tag of tags) {
    const m = tag.match(/^(?:推薦|相關|推)[:：]\s*(.+)$/);
    if (m?.[1]) {
      targets.push(m[1].trim());
    }
  }

  return Array.from(new Set(targets));
}

function extractFileUrl(fileItem: any): string {
  if (!fileItem || typeof fileItem !== "object") return "";
  return fileItem.type === "external"
    ? fileItem.external?.url || ""
    : fileItem.file?.url || "";
}

function extractCoverImage(page: any, props: Record<string, any>): string {
  // 1. 優先讀取明確指定的封面／海報欄位
  const priorityKeys = ["封面", "Cover", "海報", "Poster"];
  for (const key of priorityKeys) {
    const prop = props[key];
    if (prop?.type === "files" && Array.isArray(prop.files) && prop.files.length > 0) {
      const url = extractFileUrl(prop.files[0]);
      if (url) return url;
    }
  }

  // 2. 次要讀取 Notion 頁面頂部 Cover
  if (page?.cover) {
    const pageCoverUrl = extractFileUrl(page.cover);
    if (pageCoverUrl) return pageCoverUrl;
  }

  // 3. 最後退回第一個有內容的 files 欄位
  const fileProp = Object.values(props).find(
    (p: any) => p?.type === "files" && Array.isArray(p.files) && p.files.length > 0
  ) as any;
  if (fileProp) {
    return extractFileUrl(fileProp.files[0]);
  }

  return "";
}

function mapNotionPageToPost(page: any): BlogPost {
  const props = page.properties || {};
  const title =
    props.Name?.title?.[0]?.plain_text ||
    props.Title?.title?.[0]?.plain_text ||
    "";

  const notionDate = props.Date?.date?.start || "";
  const date = notionDate || page.created_time || "";
  const category = props.Category?.select?.name || "未分類";
  const tags = (props.Tags?.multi_select || []).map((t: any) => t.name);
  const manualRecommendations = parseManualRecommendations(props, tags);
  const originalUrl = props["Original URL"]?.url || "";

  const watchScore =
    parseNumericProperty(props["超主觀評分"]) ??
    parseNumericProperty(props["好看指數"]);
  const recommendScore =
    parseNumericProperty(props["爆米花指數"]) ??
    parseNumericProperty(props["推薦指數"]);
  let releaseYear = parseYearProperty(props["上映年份"]);

  if (!releaseYear) {
    const titleYear = title.match(/(?:19|20)\d{2}/);
    if (titleYear) releaseYear = titleYear[0];
  }

  const coverImage = extractCoverImage(page, props);

  return {
    id: page.id,
    slug: extractSlug(page),
    title,
    date,
    notionDate,
    lastEditedTime: page.last_edited_time || undefined,
    category,
    tags,
    manualRecommendations,
    originalUrl,
    coverImage,
    watchScore,
    recommendScore,
    releaseYear,
  };
}

/**
 * 查詢所有已發佈文章列表（若 Notion API 暫時異常，直接丟出 Error 讓 Vercel 保留舊快取，絕不回傳空陣列洗掉首頁）
 */
export const getAllPosts = cache(async (): Promise<BlogPost[]> => {
  if (!DATABASE_ID) {
    throw new Error("NOTION_DATABASE_ID 環境變數未設定");
  }

  let retries = 4;
  let lastError: any = null;

  while (retries > 0) {
    try {
      const allPages: any[] = [];
      let cursor: string | undefined = undefined;

      while (true) {
        const queryParams: any = {
          database_id: DATABASE_ID,
          page_size: 100,
          filter: {
            property: "發佈狀態",
            select: {
              equals: "已發佈",
            },
          },
        };
        if (cursor) {
          queryParams.start_cursor = cursor;
        }

        const response: any = await notion.databases.query(queryParams);
        allPages.push(...response.results);
        if (!response.has_more || !response.next_cursor) break;
        cursor = response.next_cursor;
      }

      const posts = allPages
        .filter((page: any) => {
          if (!page.properties || page.object !== "page") return false;
          const status = page.properties["發佈狀態"]?.select?.name;
          return status === "已發佈";
        })
        .map(mapNotionPageToPost)
        .filter((post) => {
          const t = post.title.trim();
          // 排除空白、預設「無標題」草稿或「Untitled」暫存頁面
          return (
            t !== "" &&
            t !== "無標題" &&
            t !== "Untitled" &&
            t !== "untitled"
          );
        });

      // 本地端依日期由新到舊排序（比讓 Notion 資料庫端排序更快、且不會漏掉無日期文章）
      posts.sort((a, b) => {
        const timeA = new Date(a.date).getTime() || 0;
        const timeB = new Date(b.date).getTime() || 0;
        return timeB - timeA;
      });

      return posts;
    } catch (error: any) {
      lastError = error;
      retries--;
      const attempt = 4 - retries;
      console.warn(`Notion 列表查詢第 ${attempt} 次失敗，準備重試:`, error?.message || error);
      if (retries > 0) {
        await sleep(800 * attempt);
      }
    }
  }

  // 重試全數失敗時丟出錯誤，強制 Vercel ISR 繼續沿用原本正常的舊快取畫面
  throw new Error(`Notion 列表讀取失敗: ${lastError?.message || "Unknown error"}`);
});

export const getAllPostsMeta = getAllPosts;

export const getPostBySlug = cache(async (slug: string): Promise<BlogPost | null> => {
  const cleanSlug = slug.replace(/-/g, "").toLowerCase();
  const allPosts = await getAllPosts();
  const matched = allPosts.find(
    (p) =>
      p.slug.toLowerCase() === cleanSlug ||
      p.id.replace(/-/g, "").toLowerCase() === cleanSlug
  );
  if (matched) return matched;

  if (/^[0-9a-f]{32}$/.test(cleanSlug)) {
    try {
      const page: any = await notion.pages.retrieve({ page_id: cleanSlug });
      if (page && page.properties && !page.archived && !page.in_trash) {
        const status = page.properties?.["發佈狀態"]?.select?.name;
        if (status && status !== "已發佈") {
          return null;
        }
        const mapped = mapNotionPageToPost(page);
        return mapped.title.trim() !== "" ? mapped : null;
      }
    } catch (error) {
      console.warn(`直接讀取 Notion Page 失敗 (${cleanSlug}):`, error);
    }
  }

  return null;
});

/**
 * 獲取單篇文章內文區塊（失敗時直接丟出 Error，絕不回傳空陣列導致畫面顯示「此文章尚無內文」並被快取）
 */
export const getPageBlocks = cache(async (blockId: string): Promise<NotionBlock[]> => {
  const blocks: NotionBlock[] = [];
  let cursor: string | undefined = undefined;

  while (true) {
    let retries = 5;
    let success = false;
    let lastError: any = null;

    while (retries > 0) {
      try {
        const listParams: any = {
          block_id: blockId,
          page_size: 100,
        };
        if (cursor) {
          listParams.start_cursor = cursor;
        }

        const response: any = await notion.blocks.children.list(listParams);
        blocks.push(...response.results);

        if (!response.has_more || !response.next_cursor) {
          return blocks;
        }
        cursor = response.next_cursor;
        success = true;
        break;
      } catch (error: any) {
        lastError = error;
        retries--;
        const attempt = 5 - retries;
        console.warn(
          `Notion 區塊讀取第 ${attempt} 次重試 (Block ID: ${blockId}):`,
          error?.code || error?.status || error?.message
        );
        if (retries > 0) {
          await sleep(700 * attempt);
        }
      }
    }

    if (!success) {
      // 重試全數失敗時直接丟出錯誤，防止寫入空白快取
      throw new Error(
        `Notion 區塊讀取失敗 (Block ID: ${blockId}): ${lastError?.message || "Unknown error"}`
      );
    }
  }
});