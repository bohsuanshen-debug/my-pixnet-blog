import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getAllPosts, getPostBySlug, getPageBlocks, type BlogPost, type NotionBlock } from "@/lib/notion";
import NotionRenderer from "@/components/NotionRenderer";
import AdSense from "@/components/AdSense";
import AmbientPostLayout from "@/components/AmbientPostLayout";
import ShareSection from "@/components/ShareSection";
import CommentSection from "@/components/CommentSection";
import { formatDate, getSiteUrl } from "@/lib/utils";
import { ArrowLeft, Calendar, Film, Sparkles } from "lucide-react";

// 快取 60 秒，讓 Notion 修改後的內容與評分在 1 分鐘內快速同步生效
export const revalidate = 60;
export const dynamicParams = true;

function extractCardTitle(title: string): string {
  const quoteMatch = title.match(/《([^》]+)》(.*)$/);
  return quoteMatch?.[1]?.trim() || title;
}

/**
- 打造專屬社群分享標題格式：
- 移除「影視戴爾瑞」與「超主觀評分」，保留《片名》+ 自訂副標題，爆米花指數接在最後
- 例如：《異星入境》打破你的既定印象?! (爆米花指數 8.5/10)
 */
function formatSocialShareTitle(title: string, recommendScore?: number): string {
  const quoteMatch = title.match(/《([^》]+)》(.*)$/);
  let main = title;
  let sub = "";

  if (quoteMatch) {
    main = quoteMatch[1].trim();
    sub = quoteMatch[2].trim();
  } else {
    const parts = title.split(/[｜|]/);
    main = parts[parts.length - 1].trim();
  }

  const base = sub ? `《${main}》${sub}` : (main.startsWith("《") ? main : `《${main}》`);
  return typeof recommendScore === "number" ? `${base} (爆米花指數 ${recommendScore}/10)` : base;
}

/**
- 從已讀取的 Notion 區塊中自動擷取前段真實文字作為 SEO description
- 不增加任何額外 API 請求
 */
function extractSeoDescriptionFromBlocks(blocks: NotionBlock[], fallbackTitle: string, maxLen = 155): string {
  const textChunks: string[] = [];

  for (const block of blocks) {
    const richText =
      block[block.type]?.rich_text ||
      (block.type === "paragraph" ? block.paragraph?.rich_text : null);

    if (Array.isArray(richText) && richText.length > 0) {
      const plain = richText
        .map((t: any) => t?.plain_text || "")
        .join("")
        .replace(/\s+/g, " ")
        .trim();

      // 略過過短的小標題或純分隔線
      if (plain.length >= 12 && !plain.startsWith("http")) {
        textChunks.push(plain);
      }
    }

    if (textChunks.join(" ").length >= maxLen + 40) {
      break;
    }
  }

  const combined = textChunks.join(" ").trim();
  if (!combined) {
    return `${fallbackTitle} - 由沈伯（戴爾瑞）撰寫的深度影評與觀後心得。`;
  }

  if (combined.length <= maxLen) {
    return combined;
  }

  return `${combined.slice(0, maxLen - 1).trim()}…`;
}

function normalizeTitleForMatch(rawTitle: string): string {
  return rawTitle
    .toLowerCase()
    .replace(/[（(][^）)]*[）)]/g, "") // 移除 (S2)、(下) 等括號後綴
    .replace(/[\s：:｜|·・\-—_!！?？,，.。]/g, "")
    .trim();
}

/**
- 計算兩片名之間「最長連續相同字數」
- 門檻為 >= 3 個字才算有關聯，避免 2 字常見詞誤判
 */
function getLongestCommonSubstringLength(titleA: string, titleB: string): number {
  const normA = normalizeTitleForMatch(titleA);
  const normB = normalizeTitleForMatch(titleB);
  if (normA.length < 3 || normB.length < 3) return 0;

  let maxLen = 0;
  for (let i = 0; i < normA.length; i++) {
    for (let j = 0; j < normB.length; j++) {
      let k = 0;
      while (
        i + k < normA.length &&
        j + k < normB.length &&
        normA[i + k] === normB[j + k]
      ) {
        k += 1;
      }
      if (k > maxLen) {
        maxLen = k;
      }
    }
  }

  return maxLen >= 3 ? maxLen : 0;
}

function matchesManualTarget(candidate: BlogPost, target: string): boolean {
  const cleanTarget = target.trim().toLowerCase();
  if (!cleanTarget) return false;

  const cleanId = candidate.id.replace(/-/g, "").toLowerCase();
  const cleanSlug = candidate.slug.toLowerCase();
  const fullTitle = candidate.title.toLowerCase();
  const shortTitle = extractCardTitle(candidate.title).toLowerCase();
  const hasMatchingTag = (candidate.tags || []).some(
    (t) => t.trim().toLowerCase() === cleanTarget
  );

  return (
    cleanId === cleanTarget.replace(/-/g, "") ||
    cleanSlug === cleanTarget ||
    fullTitle.includes(cleanTarget) ||
    shortTitle.includes(cleanTarget) ||
    hasMatchingTag
  );
}

/**
- 標籤重疊挑選邏輯（第 2 格無片名符合時，及第 3～5 格共用）：
- Tags 交集越多排越前面，交集相同時日期新的優先；
- 手動推薦／片名關聯／同分類只作日期也相同時的最後 tie-breaker，不改變上述順序；
- 若沒有任何標籤重疊的文章，回傳 pool 第一篇（呼叫端 pool 已依日期由新到舊排序，即最新文章補足）。
 */
function pickBestTagRelatedPost(
  currentPost: BlogPost,
  pool: BlogPost[],
  currentMainTitle: string
): BlogPost | undefined {
  if (pool.length === 0) return undefined;

  const manualTargets = currentPost.manualRecommendations || [];
  const currentTags = new Set(
    (currentPost.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean)
  );

  const scored = pool
    .map((p) => {
      const candidateUniqueTags = new Set(
        (p.tags || []).map((t) => t.trim().toLowerCase()).filter(Boolean)
      );
      let sharedTagsCount = 0;
      candidateUniqueTags.forEach((tag) => {
        if (currentTags.has(tag)) sharedTagsCount += 1;
      });

      const isManual = manualTargets.some((target) => matchesManualTarget(p, target)) ? 1 : 0;
      const commonTitleLen = getLongestCommonSubstringLength(
        currentMainTitle,
        extractCardTitle(p.title)
      );
      const sameCategory = currentPost.category && p.category === currentPost.category ? 1 : 0;
      const timeWeight = new Date(p.date).getTime() || 0;

      return {
        post: p,
        sharedTagsCount,
        isManual,
        commonTitleLen,
        sameCategory,
        timeWeight,
      };
    })
    .filter((item) => item.sharedTagsCount > 0)
    .sort((a, b) => {
      if (b.sharedTagsCount !== a.sharedTagsCount) {
        return b.sharedTagsCount - a.sharedTagsCount;
      }
      if (b.timeWeight !== a.timeWeight) {
        return b.timeWeight - a.timeWeight;
      }
      if (b.isManual !== a.isManual) {
        return b.isManual - a.isManual;
      }
      if (b.commonTitleLen !== a.commonTitleLen) {
        return b.commonTitleLen - a.commonTitleLen;
      }
      return b.sameCategory - a.sameCategory;
    });

  return scored[0]?.post || pool[0];
}

/**
- 推薦槽位挑選：
- 第 1 格：同分類中 Notion Date 欄位最新的一篇（Date 為空者排最後，不以建立時間代替）
- 第 2 格：片名連續 3 個字以上相同且共同字數最多的文章；若無則比照標籤重疊機制
- 第 3～5 格：標籤重疊程度排序（交集相同時日期新優先；不足則由最新文章往下補足）
 */
function getRelatedPosts(currentPost: BlogPost, allPosts: BlogPost[], limit = 5): BlogPost[] {
  const candidates = allPosts
    .filter((p) => p.id !== currentPost.id)
    .sort((a, b) => (new Date(b.date).getTime() || 0) - (new Date(a.date).getTime() || 0));

  const pickedIds = new Set<string>();
  const result: BlogPost[] = [];

  // ── 第 1 格：同分類中 Notion Date 欄位最新的一篇（Date 為空排最後） ──
  const latestSameCategory = candidates
    .filter((p) => currentPost.category && p.category === currentPost.category)
    .sort(
      (a, b) =>
        (new Date(b.notionDate || "").getTime() || 0) -
        (new Date(a.notionDate || "").getTime() || 0)
    )[0];
  if (latestSameCategory) {
    result.push(latestSameCategory);
    pickedIds.add(latestSameCategory.id);
  } else if (candidates[0]) {
    result.push(candidates[0]);
    pickedIds.add(candidates[0].id);
  }

  // ── 第 2 格：片名連續 3 個字以上相同的文章（共同字數越多越前面）；若無則比照標籤重疊機制 ──
  const currentMainTitle = extractCardTitle(currentPost.title);
  const slot2Pool = candidates.filter((p) => !pickedIds.has(p.id));
  const titleMatched = slot2Pool
    .map((p) => {
      const commonLen = getLongestCommonSubstringLength(
        currentMainTitle,
        extractCardTitle(p.title)
      );
      const sameCategory = currentPost.category && p.category === currentPost.category ? 1 : 0;
      const timeWeight = new Date(p.date).getTime() || 0;
      return { post: p, commonLen, sameCategory, timeWeight };
    })
    .filter((item) => item.commonLen >= 3)
    .sort((a, b) => {
      if (b.commonLen !== a.commonLen) return b.commonLen - a.commonLen;
      if (b.sameCategory !== a.sameCategory) return b.sameCategory - a.sameCategory;
      return b.timeWeight - a.timeWeight;
    });

  if (titleMatched[0]) {
    result.push(titleMatched[0].post);
    pickedIds.add(titleMatched[0].post.id);
  } else {
    const fallbackSlot2 = pickBestTagRelatedPost(currentPost, slot2Pool, currentMainTitle);
    if (fallbackSlot2) {
      result.push(fallbackSlot2);
      pickedIds.add(fallbackSlot2.id);
    }
  }

  // ── 第 3 格起：相同標記（Tags）越多的文章（不足則補最新文章） ──
  while (result.length < limit) {
    const remainingPool = candidates.filter((p) => !pickedIds.has(p.id));
    if (remainingPool.length === 0) break;

    const nextPick = pickBestTagRelatedPost(currentPost, remainingPool, currentMainTitle);
    if (!nextPick) break;

    result.push(nextPick);
    pickedIds.add(nextPick.id);
  }

  return result.slice(0, limit);
}

/**
- 手機與電腦皆保持「《片名》前段一行 + 副標一行」結構；
- 手機版前段加上 whitespace-nowrap 並自動縮放字級，避免在手機螢幕上把片名斷成兩行。
 */
function renderFormattedMainTitle(title: string) {
  const match = title.match(/^(.*《[^》]+》)\s*(.+)$/);
  if (!match) {
    return title;
  }

  const headPart = match[1].trim();
  const tailPart = match[2].trim();

  if (!tailPart) {
    return headPart;
  }

  return (
    <>
      <span className="inline-block max-w-full sm:whitespace-normal whitespace-nowrap text-[clamp(1.05rem,4.4vw,1.6rem)] sm:text-[1em]">
        {headPart}
      </span>
      <br />
      <span className="mt-1.5 sm:mt-1 inline-block text-[clamp(0.95rem,3.9vw,1.35rem)] sm:text-[0.82em] font-bold text-neutral-800 dark:text-neutral-200">
        {tailPart}
      </span>
    </>
  );
}

// 建置期不並行預編譯文章，避免部署瞬間同時發送數十次 Notion API 請求觸發 429 限流
export async function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  try {
    const post = await getPostBySlug(params.slug);
    if (!post) {
      return { title: "文章不存在" };
    }

    const siteUrl = getSiteUrl();
    const postUrl = `${siteUrl}/posts/${post.slug}`;
    const pureWorkTitle = extractCardTitle(post.title);

    // 沿用 React cache() 快取的 blocks，不產生重複 Notion API 呼叫
    let dynamicDescription = post.excerpt || "";
    if (!dynamicDescription) {
      try {
        const blocks = await getPageBlocks(post.id);
        dynamicDescription = extractSeoDescriptionFromBlocks(blocks, pureWorkTitle);
      } catch {
        dynamicDescription = `《${pureWorkTitle}》無雷／有雷深度影評與觀後感，由戴爾瑞撰寫。`;
      }
    }

    const socialShareTitle = formatSocialShareTitle(post.title, post.recommendScore);

    return {
      title: post.title,
      description: dynamicDescription,
      keywords: [pureWorkTitle, `${pureWorkTitle} 影評`, `${pureWorkTitle} 心得`, ...(post.tags || []), "影視戴爾瑞"],
      alternates: {
        canonical: postUrl,
      },
      openGraph: {
        title: socialShareTitle,
        description: dynamicDescription,
        url: postUrl,
        type: "article",
        publishedTime: post.date,
        authors: ["戴爾瑞"],
        tags: post.tags,
        images: post.coverImage ? [{ url: post.coverImage, alt: `${pureWorkTitle} 海報封面` }] : [],
      },
      twitter: {
        card: "summary_large_image",
        title: socialShareTitle,
        description: dynamicDescription,
        images: post.coverImage ? [post.coverImage] : [],
      },
    };
  } catch {
    return { title: "影視戴爾瑞" };
  }
}

export default async function PostPage({
  params,
}: {
  params: { slug: string };
}) {
  const post = await getPostBySlug(params.slug);
  if (!post) {
    notFound();
  }

  // 循序讀取區塊與全站對照表，避免單一頁面同時發起多條並發請求搶佔頻寬
  const blocks = await getPageBlocks(post.id);

  // 雙重保險：若回傳區塊為空，丟出錯誤阻止寫入空白快取
  if (!blocks || blocks.length === 0) {
    throw new Error(`文章區塊為空，拒絕快取空白頁面 (Slug: ${params.slug})`);
  }

  let relatedPostLinks: { slug: string; title: string }[] = [];
  let sidebarRecommendedPosts: BlogPost[] = [];
  let mobileRecommendedPosts: BlogPost[] = [];
  try {
    const allPosts = await getAllPosts();
    relatedPostLinks = allPosts
      .filter((p) => p.id !== post.id)
      .map((p) => ({ slug: p.slug, title: p.title }));
    sidebarRecommendedPosts = getRelatedPosts(post, allPosts, 5);
    mobileRecommendedPosts = sidebarRecommendedPosts;
  } catch {
    // 延伸閱讀與相關推薦為非核心功能，失敗時靜默略過不影響主內文顯示
  }

  const titleParts = post.title.split("｜").map((part) => part.trim()).filter(Boolean);
  const hasSeriesPrefix =
    titleParts.length >= 2 &&
    (titleParts[0].includes("影評") ||
      titleParts[0].includes("電影日記簿") ||
      titleParts[0].includes("影集說大話"));

  const seriesPrefix = hasSeriesPrefix ? titleParts.slice(0, -1).join(" ｜ ") : null;
  const cleanMainTitle = hasSeriesPrefix ? titleParts[titleParts.length - 1] : post.title;
  const pureWorkTitle = extractCardTitle(post.title);
  const seoDescription = post.excerpt || extractSeoDescriptionFromBlocks(blocks, pureWorkTitle);

  const siteUrl = getSiteUrl();
  const postUrl = `${siteUrl}/posts/${post.slug}`;

  const isTvSeries =
    post.category?.includes("影集") ||
    post.title.includes("影集說大話") ||
    /\(S\d+/i.test(post.title);
  const isVideoGame =
    post.category?.includes("電玩") || post.title.includes("電玩");

  const reviewedItemType = isVideoGame
    ? "VideoGame"
    : isTvSeries
    ? "TVSeries"
    : "Movie";

  const ratingEntry =
    post.watchScore !== undefined
      ? {
          "@type": "Rating",
          ratingValue: post.watchScore,
          bestRating: 100,
          worstRating: 0,
          description: "超主觀評分（滿分 100 分）",
        }
      : post.recommendScore !== undefined
      ? {
          "@type": "Rating",
          ratingValue: post.recommendScore,
          bestRating: 10,
          worstRating: 0,
          description: "爆米花指數（滿分 10 分）",
        }
      : undefined;

  const categoryName = post.category || "影評分享";
  const categoryUrl =
    post.category && post.category !== "未分類"
      ? `${siteUrl}/?category=${encodeURIComponent(post.category)}`
      : siteUrl;

  const jsonLd: Record<string, any> = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${postUrl}#article`,
        headline: post.title,
        description: seoDescription,
        datePublished: post.date,
        dateModified: post.date,
        inLanguage: "zh-TW",
        ...(post.category ? { articleSection: post.category } : {}),
        ...(post.tags?.length ? { keywords: post.tags } : {}),
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": postUrl,
        },
        author: {
          "@type": "Person",
          name: "戴爾瑞",
          alternateName: "沈伯",
          url: `${siteUrl}/about`,
        },
        publisher: {
          "@type": "Organization",
          name: "影視戴爾瑞",
          url: siteUrl,
          logo: {
            "@type": "ImageObject",
            url: `${siteUrl}/logo.jpg`,
          },
        },
        image: post.coverImage || undefined,
      },
      {
        "@type": "Review",
        "@id": `${postUrl}#review`,
        name: `${pureWorkTitle} 影評｜${post.title}`,
        reviewBody: seoDescription,
        datePublished: post.date,
        inLanguage: "zh-TW",
        url: postUrl,
        author: {
          "@type": "Person",
          name: "戴爾瑞",
          alternateName: "沈伯",
          url: `${siteUrl}/about`,
        },
        publisher: {
          "@type": "Organization",
          name: "影視戴爾瑞",
          url: siteUrl,
          logo: {
            "@type": "ImageObject",
            url: `${siteUrl}/logo.jpg`,
          },
        },
        itemReviewed: {
          "@type": reviewedItemType,
          name: pureWorkTitle,
          ...(post.releaseYear ? { dateCreated: post.releaseYear } : {}),
          ...(post.coverImage ? { image: post.coverImage } : {}),
        },
        ...(ratingEntry ? { reviewRating: ratingEntry } : {}),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${postUrl}#breadcrumb`,
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "首頁",
            item: siteUrl,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: categoryName,
            item: categoryUrl,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: pureWorkTitle,
            item: postUrl,
          },
        ],
      },
    ],
  };

  return (
    <AmbientPostLayout coverImage={post.coverImage} maxWidthClass="max-w-7xl">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 返回按鈕 */}
      <div className="mb-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-600 hover:text-amber-600 dark:text-neutral-400 dark:hover:text-amber-500 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>返回文章列表</span>
        </Link>
      </div>

      {/* 置中橫跨最上方的文章標頭（桌機超大氣勢、手機自動等比不亂折行） */}
      <header className="mb-10 border-b border-neutral-200/80 pb-8 text-center dark:border-neutral-800">
        <div className="flex flex-wrap items-center justify-center gap-2.5 text-xs text-neutral-600 dark:text-neutral-400 mb-3.5 font-medium">
          {post.category && (
            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-2.5 py-0.5 font-semibold text-amber-800 dark:bg-amber-400/10 dark:text-amber-300">
              <Film className="h-3 w-3" />
              {post.category}
            </span>
          )}
          <span className="flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" />
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </span>
        </div>

        {/* 主標題區塊 */}
        <div className="mx-auto max-w-6xl space-y-2 px-1 sm:px-2">
          {seriesPrefix && (
            <p className="text-xs sm:text-base font-bold tracking-wider text-amber-700 dark:text-amber-400">
              {seriesPrefix}
            </p>
          )}
          <h1 className="font-serif text-[clamp(1.1rem,4.4vw,1.65rem)] sm:text-[clamp(1.75rem,4vw,3.35rem)] font-black tracking-tight text-neutral-900 dark:text-neutral-100 leading-[1.28] sm:leading-[1.22]">
            {renderFormattedMainTitle(cleanMainTitle)}
          </h1>
        </div>

        {/* 評分膠囊（若有設定） */}
        {(post.watchScore !== undefined || post.recommendScore !== undefined) && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {post.watchScore !== undefined && (
              <span className="inline-flex items-center rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                超主觀評分 {post.watchScore}/100
              </span>
            )}
            {post.recommendScore !== undefined && (
              <span className="inline-flex items-center rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-300">
                爆米花指數 {post.recommendScore}/10
              </span>
            )}
          </div>
        )}
      </header>

      {/* 雙欄主要佈局（桌機版左文右欄；手機版單欄） */}
      <div className="flex flex-col lg:flex-row items-start gap-8 xl:gap-10">
        {/* ── 左側：文章主內容區 ── */}
        <div className="w-full flex-1 min-w-0">
          {/* 廣告版位：文章頁頂部廣告 */}
          <AdSense slotType="article-top" />

          {/* 核心文章內文渲染器 */}
          <main className="my-8 text-neutral-900 dark:text-neutral-100">
            <NotionRenderer
              blocks={blocks}
              insertInArticleAd={true}
              allPosts={relatedPostLinks}
            />
          </main>

          {/* 社群快捷分享與推坑卡片模組 */}
          <ShareSection
            title={post.title}
            pureTitle={pureWorkTitle}
            url={postUrl}
            recommendScore={post.recommendScore}
            excerpt={seoDescription}
          />

          {/* 讀者討論區（Giscus） */}
          <CommentSection slug={post.slug} />

          {/* 手機版文章結尾 5 篇相關影評推薦卡片（桌機版隱藏改放右側欄，同樣 5 篇） */}
          {mobileRecommendedPosts.length > 0 && (
            <section
              aria-label="相關影評推薦"
              className="my-10 block lg:hidden rounded-2xl border border-white/60 bg-white/35 p-5 sm:p-6 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-2xl dark:border-slate-700/50 dark:bg-slate-900/35"
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="inline-flex items-center gap-2 text-base sm:text-lg font-bold text-[#455230] dark:text-amber-300">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>相關影評推薦</span>
                </h2>
                <Link
                  href="/"
                  className="text-xs font-semibold text-slate-600 hover:text-[#455230] dark:text-slate-400 dark:hover:text-amber-300 transition-colors"
                >
                  看全部文章 →
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {mobileRecommendedPosts.map((item, idx) => {
                  const cardTitle = extractCardTitle(item.title);
                  return (
                    <Link
                      key={item.id}
                      href={`/posts/${item.slug}`}
                      className="group flex items-stretch justify-between gap-3 rounded-xl border border-white/60 bg-white/45 p-3.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-white hover:bg-white/70 hover:shadow-md dark:border-slate-700/50 dark:bg-slate-800/40 dark:hover:border-slate-500 dark:hover:bg-slate-800/70"
                    >
                      <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-lg border border-white/70 bg-white/30 dark:border-slate-700/60 dark:bg-slate-900/40">
                        {item.coverImage ? (
                          <Image
                            src={item.coverImage}
                            alt={`${cardTitle} 海報封面`}
                            fill
                            sizes="64px"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-400 dark:text-slate-600">
                            <Film className="h-5 w-5 opacity-50" />
                          </div>
                        )}
                                              <span className="absolute top-1 left-1 flex h-4 w-4 items-center justify-center rounded bg-[#455230]/90 text-[10px] font-bold text-[#EBEBD8] shadow-xs">
                          {idx + 1}
                        </span>
                      </div>

                      <div className="flex flex-1 min-w-0 flex-col justify-between">
                        <div className="min-w-0">
                          <span className="inline-block rounded bg-[#455230]/10 px-2 py-0.5 text-[11px] font-semibold text-[#455230] dark:bg-amber-400/15 dark:text-amber-300">
                            {item.category || "影評"}
                          </span>
                          <time
                            dateTime={item.date}
                            className="ml-2 text-[11px] font-medium text-slate-600 dark:text-slate-300"
                          >
                            {formatDate(item.date)}
                          </time>
                          <h3 className="mt-1.5 text-sm font-bold leading-snug text-slate-900 group-hover:text-[#455230] dark:text-slate-100 dark:group-hover:text-amber-300 line-clamp-2 transition-colors">
                            {cardTitle}
                          </h3>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                          {item.watchScore !== undefined && (
                            <span className="rounded bg-[#455230] px-2 py-0.5 text-[#EBEBD8] dark:bg-amber-400/20 dark:text-amber-200">
                              {item.watchScore}分
                            </span>
                          )}
                          {item.recommendScore !== undefined && (
                            <span className="rounded bg-[#EBEBD8] px-2 py-0.5 text-[#455230] dark:bg-emerald-950/60 dark:text-emerald-300">
                              爆米花 {item.recommendScore}/10
                            </span>
                          )}
                        </div>
                      </div>

                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* 廣告版位：文章底部廣告 */}
          <AdSense slotType="article-bottom" />
        </div>

        {/* ── 右側：電腦版側邊欄（廣告位 + 5 篇相關影評推薦 + Sticky 廣告位） ── */}
        <aside
          aria-label="側邊推薦與廣告欄"
          className="hidden lg:block w-full lg:w-[320px] xl:w-[340px] shrink-0 space-y-6"
        >
          {/* 側邊廣告位 1（頂部） */}
          <div className="rounded-2xl border border-white/60 bg-white/35 p-3 shadow-[0_8px_30px_rgb(0,0,0,0.03)] backdrop-blur-2xl dark:border-slate-700/50 dark:bg-slate-900/35">
            <p className="mb-1.5 text-center text-[10px] font-medium tracking-widest text-slate-600 dark:text-slate-300 uppercase select-none">
              Advertisement
            </p>
            <AdSense slotType="article-top" />
          </div>

          {/* 相關影評推薦（5 篇直列清單） */}
          {sidebarRecommendedPosts.length > 0 && (
            <section
              aria-label="相關影評推薦"
              className="rounded-2xl border border-white/60 bg-white/40 p-4 sm:p-5 shadow-[0_8px_30px_rgb(0,0,0,0.04)] backdrop-blur-2xl dark:border-slate-700/50 dark:bg-slate-900/35"
            >
              <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-[#455230]/15 pb-3 dark:border-white/10">
                <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-[#455230] dark:text-amber-300">
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>相關影評推薦</span>
                </h2>
                <Link
                  href="/"
                  className="text-xs font-semibold text-slate-600 hover:text-[#455230] dark:text-slate-400 dark:hover:text-amber-300 transition-colors"
                >
                  全部 →
                </Link>
              </div>

              <div className="space-y-3">
                {sidebarRecommendedPosts.map((item, idx) => {
                  const cardTitle = extractCardTitle(item.title);
                  return (
                    <Link
                      key={item.id}
                      href={`/posts/${item.slug}`}
                      className="group flex items-center gap-3 rounded-xl border border-white/60 bg-white/50 p-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-white hover:bg-white/80 hover:shadow-sm dark:border-slate-700/50 dark:bg-slate-800/45 dark:hover:border-slate-500 dark:hover:bg-slate-800/75"
                    >
                      {/* 海報縮圖 + 序號角標 */}
                      <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-lg border border-white/70 bg-white/30 dark:border-slate-700/60 dark:bg-slate-900/40">
                        {item.coverImage ? (
                          <Image
                            src={item.coverImage}
                            alt={`${cardTitle} 海報封面`}
                            fill
                            sizes="56px"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-slate-400 dark:text-slate-600">
                            <Film className="h-4 w-4 opacity-50" />
                          </div>
                        )}
                        <span className="absolute top-1 left-1 flex h-4 w-4 items-center justify-center rounded bg-[#455230]/90 text-[10px] font-bold text-[#EBEBD8] shadow-xs">
                          {idx + 1}
                        </span>
                      </div>

                      {/* 片名、分類與評分 */}
                      <div className="flex flex-1 min-w-0 flex-col justify-between">
                        <div>
                          <span className="inline-block rounded bg-[#455230]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[#455230] dark:bg-amber-400/15 dark:text-amber-300">
                            {item.category || "影評"}
                          </span>
                          <time
                            dateTime={item.date}
                            className="ml-1.5 text-[10px] font-medium text-slate-600 dark:text-slate-300"
                          >
                            {formatDate(item.date)}
                          </time>
                          <h3 className="mt-1 text-xs sm:text-sm font-bold leading-snug text-slate-900 group-hover:text-[#455230] dark:text-slate-100 dark:group-hover:text-amber-300 line-clamp-2 transition-colors">
                            {cardTitle}
                          </h3>
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[10px] font-semibold">
                          {item.watchScore !== undefined && (
                            <span className="rounded bg-[#455230] px-1.5 py-0.5 text-[#EBEBD8] dark:bg-amber-400/20 dark:text-amber-200">
                              {item.watchScore}分
                            </span>
                          )}
                          {item.recommendScore !== undefined && (
                            <span className="rounded bg-[#EBEBD8] px-1.5 py-0.5 text-[#455230] dark:bg-emerald-950/60 dark:text-emerald-300">
                              爆米花 {item.recommendScore}/10
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {/* 側邊廣告位 2（Sticky 隨捲動停留） */}
          <div className="lg:sticky lg:top-24 rounded-2xl border border-white/60 bg-white/35 p-3 shadow-[0_8px_30px_rgb(0,0,0,0.03)] backdrop-blur-2xl dark:border-slate-700/50 dark:bg-slate-900/35">
            <p className="mb-1.5 text-center text-[10px] font-medium tracking-widest text-slate-600 dark:text-slate-300 uppercase select-none">
              Advertisement
            </p>
            <AdSense slotType="article-bottom" />
          </div>
        </aside>
      </div>
    </AmbientPostLayout>
  );
}