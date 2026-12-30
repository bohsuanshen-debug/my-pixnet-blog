import React from "react";
import Link from "next/link";
import Image from "next/image";
import { BlogPost } from "@/lib/notion";
import { formatDate } from "@/lib/utils";
import { Calendar, ArrowRight, Film } from "lucide-react";

// ─── 標題拆行：前綴小字行＋片名限一行（放大）＋副標行 ──────────────────────
// 第一行「影評｜分類」前綴小字（muted），第二行《片名》放大限一行，
// 第三行副標。片名行 nowrap 不換行，字體依片名長度分級縮放保底，
// 不截字、不溢出。
// titleSizeClasses 依序為 [短, 中, 長, 特長] 四級字體 class。
// 沒有《...》或格式不同時原樣顯示，不拆行。
function SplitTitle({
  title,
  titleSizeClasses,
  subtitleClassName,
  prefixClassName,
}: {
  title: string;
  titleSizeClasses: [string, string, string, string];
  subtitleClassName: string;
  prefixClassName: string;
}) {
  const match = title.match(/《[^》]*》/);
  if (!match || match.index === undefined) return <>{title}</>;
  const prefix = title.slice(0, match.index).trim().replace(/｜$/, "").trim();
  const head = match[0];
  const subtitle = title.slice(match.index + head.length).trim();
  const len = head.length;
  const sizeClass =
    len <= 12
      ? titleSizeClasses[0]
      : len <= 16
        ? titleSizeClasses[1]
        : len <= 20
          ? titleSizeClasses[2]
          : titleSizeClasses[3];
  return (
    <>
      {prefix && (
        <span className={`block ${prefixClassName}`}>{prefix}</span>
      )}
      <span className={`block whitespace-nowrap ${sizeClass}`}>{head}</span>
      {subtitle && (
        <span className={`block ${subtitleClassName}`}>{subtitle}</span>
      )}
    </>
  );
}

// ─── 主 Hero 卡（最新一篇，全寬大圖）────────────────────────────────────────
function HeroMain({ post }: { post: BlogPost }) {
  const hasRatings =
    post.watchScore !== undefined || post.recommendScore !== undefined;

  return (
    <Link
      href={`/posts/${post.slug}`}
      className="group relative block w-full lg:h-full overflow-hidden rounded-2xl bg-[#EBEBD8] dark:bg-slate-900 shadow-lg hover:shadow-xl transition-shadow duration-300 focus:outline-none"
    >
      {/* 背景封面圖 */}
      <div className="relative h-[340px] sm:h-[420px] md:h-[500px] lg:h-[540px] w-full bg-[#EBEBD8] dark:bg-slate-950">
        {post.coverImage ? (
          <Image
            src={post.coverImage}
            alt={post.title}
            fill
            sizes="(max-width: 768px) 100vw, 960px"
            className="object-cover lg:object-contain transition-transform duration-700 ease-out group-hover:scale-105 brightness-75 lg:brightness-90"
            placeholder="blur"
            blurDataURL="data:image/svg+xml;base64,PHN2ZyB4bWxucz0naHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmcnIHdpZHRoPScxNicgaGVpZ2h0PSc5Jz48cmVjdCB3aWR0aD0nMTYnIGhlaWdodD0nOScgZmlsbD0nI0VCRUJEOCcvPjwvc3ZnPg=="
            priority
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-amber-900 to-slate-900 flex items-center justify-center">
            <Film className="h-20 w-20 text-amber-500/40" />
          </div>
        )}

        {/* 漸層遮罩：讓文字清晰可讀 */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      </div>

      {/* 文字疊層（固定在圖片底部） */}
      <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-7">
        {/* 分類 + 日期 + 評分徽章 */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {post.category && (
            <span className="rounded-md bg-amber-500 px-2.5 py-0.5 text-xs font-semibold text-white shadow">
              {post.category}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-xs text-white/90">
            <Calendar className="h-3 w-3" />
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </span>

          {hasRatings && (
            <div className="inline-flex flex-wrap items-center gap-1.5">
              {post.watchScore !== undefined && (
                <span className="inline-flex items-center rounded-lg border border-[#455230]/25 bg-[#455230] px-2.5 py-1 text-xs font-semibold text-[#EBEBD8] shadow-xs backdrop-blur-sm">
                  超主觀評分 {post.watchScore}
                </span>
              )}
              {post.recommendScore !== undefined && (
                <span className="inline-flex items-center rounded-lg border border-[#637545]/35 bg-[#EBEBD8]/90 px-2.5 py-1 text-xs font-semibold text-[#455230] shadow-xs backdrop-blur-sm">
                  爆米花指數 {post.recommendScore}/10
                </span>
              )}
            </div>
          )}

          <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-amber-300 group-hover:text-amber-200 transition-colors">
            閱讀全文 <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>

        {/* 標題 */}
        <h2 className="font-serif text-xl sm:text-2xl md:text-3xl lg:text-2xl font-bold leading-snug text-white group-hover:text-amber-100 transition-colors line-clamp-4 lg:line-clamp-none">
          <SplitTitle
            title={post.title}
            titleSizeClasses={[
              "text-[1.18em]",
              "text-[1.02em]",
              "text-[0.9em]",
              "text-[0.78em]",
            ]}
            subtitleClassName="mt-1 text-[0.82em] font-semibold"
            prefixClassName="mb-0.5 text-xs sm:text-sm font-medium text-white/70"
          />
        </h2>
      </div>
    </Link>
  );
}

// ─── 次要精選卡（第2、3篇，並排） ────────────────────────────────────────────
function HeroSecondary({ post }: { post: BlogPost }) {
  const hasRatings =
    post.watchScore !== undefined || post.recommendScore !== undefined;

  return (
    <Link
      href={`/posts/${post.slug}`}
      className="group relative block lg:flex lg:flex-1 lg:items-stretch lg:gap-5 overflow-hidden rounded-2xl bg-[#EBEBD8] dark:bg-slate-900 lg:bg-white/25 lg:p-5 lg:border lg:border-white/50 lg:backdrop-blur-2xl lg:hover:bg-white/40 lg:hover:border-white dark:lg:bg-slate-900/25 dark:lg:border-slate-700/40 shadow hover:shadow-lg transition-all duration-300 focus:outline-none"
    >
      {/* 封面圖 */}
      <div className="relative h-44 sm:h-52 lg:h-auto lg:min-h-[210px] lg:w-64 lg:shrink-0 lg:rounded-xl lg:overflow-hidden w-full">
        {post.coverImage ? (
          <Image
            src={post.coverImage}
            alt={post.title}
            fill
            sizes="(max-width: 768px) 100vw, 460px"
            className="object-cover transition-transform duration-500 ease-out group-hover:scale-105 brightness-70 lg:brightness-100"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center">
            <Film className="h-10 w-10 text-slate-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent lg:hidden" />
      </div>

      {/* 手機版文字疊層（維持原樣） */}
      <div className="absolute bottom-0 left-0 right-0 p-4 lg:hidden">
        <div className="flex flex-wrap items-center gap-1.5 mb-2">
          {post.category && (
            <span className="rounded-md bg-amber-500/90 px-2 py-0.5 text-[11px] font-semibold text-white">
              {post.category}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] text-white/85">
            <Calendar className="h-2.5 w-2.5" />
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </span>

          {hasRatings && (
            <div className="inline-flex flex-wrap items-center gap-1.5">
              {post.watchScore !== undefined && (
                <span className="inline-flex items-center rounded border border-[#455230]/25 bg-[#455230] px-2 py-0.5 text-[11px] font-semibold text-[#EBEBD8] shadow-xs backdrop-blur-sm">
                  超主觀評分 {post.watchScore}
                </span>
              )}
              {post.recommendScore !== undefined && (
                <span className="inline-flex items-center rounded border border-[#637545]/35 bg-[#EBEBD8]/90 px-2 py-0.5 text-[11px] font-semibold text-[#455230] shadow-xs backdrop-blur-sm">
                  爆米花指數 {post.recommendScore}/10
                </span>
              )}
            </div>
          )}
        </div>

        <h3 className="font-sans text-sm sm:text-base font-semibold leading-snug text-white group-hover:text-amber-200 transition-colors line-clamp-4">
          <SplitTitle
            title={post.title}
            titleSizeClasses={[
              "text-[19px] sm:text-[21px] font-bold",
              "text-[17px] sm:text-[19px] font-bold",
              "text-[15px] sm:text-[17px] font-bold",
              "text-[13px] sm:text-[15px] font-bold",
            ]}
            subtitleClassName="mt-0.5 text-[0.92em]"
            prefixClassName="mb-0.5 text-[11px] font-medium text-white/70"
          />
        </h3>
      </div>

      {/* 電腦版右側白底文字區 */}
      <div className="hidden lg:flex lg:flex-1 lg:min-w-0 lg:flex-col lg:justify-between lg:py-1">
        <div>
          <h3 className="font-sans text-lg font-bold leading-snug text-slate-900 dark:text-slate-100 group-hover:text-[#455230] dark:group-hover:text-amber-400 transition-colors">
            <SplitTitle
              title={post.title}
              titleSizeClasses={[
                "text-2xl",
                "text-[21px]",
                "text-lg",
                "text-base",
              ]}
              subtitleClassName="mt-1 text-base font-semibold"
              prefixClassName="mb-0.5 text-xs font-medium text-slate-500 dark:text-slate-400"
            />
          </h3>

          {post.excerpt && (
            <p className="mt-2 text-sm text-slate-700 dark:text-slate-300 line-clamp-3 leading-relaxed">
              {post.excerpt}
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          {hasRatings && (
            <div className="inline-flex flex-wrap items-center gap-1.5">
              {post.watchScore !== undefined && (
                <span className="inline-flex items-center rounded-md bg-[#455230] px-2 py-0.5 text-[11px] font-semibold text-[#EBEBD8]">
                  超主觀評分 {post.watchScore}
                </span>
              )}
              {post.recommendScore !== undefined && (
                <span className="inline-flex items-center rounded-md bg-[#EBEBD8] px-2 py-0.5 text-[11px] font-semibold text-[#455230]">
                  爆米花指數 {post.recommendScore}/10
                </span>
              )}
            </div>
          )}

          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 ml-auto">
            <time dateTime={post.date}>{formatDate(post.date)}</time>
          </span>
        </div>
      </div>
    </Link>
  );
}

// ─── 匯出：整個精選 Hero 區塊 ─────────────────────────────────────────────────
export default function FeaturedHero({ posts }: { posts: BlogPost[] }) {
  if (posts.length === 0) return null;

  const [hero, ...rest] = posts;

  const secondaryPosts = rest.slice(0, 2);

  return (
    <section className="mb-10">
      {/* 區塊標題 */}
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-serif text-lg sm:text-xl font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <span className="inline-block h-5 w-1 rounded-full bg-amber-500" />
          最新精選
        </h2>

        <span className="text-xs font-medium text-[#455230] dark:text-slate-300">最新 {posts.length > 3 ? 3 : posts.length} 篇</span>
      </div>

      <div className="lg:grid lg:grid-cols-12 lg:gap-5 lg:items-stretch">
        {/* Hero 主卡 */}
        <div className="lg:col-span-5">
          <HeroMain post={hero} />
        </div>

        {/* 次要精選（電腦版右側上下排列，手機版維持下方並排） */}
        {secondaryPosts.length > 0 && (
          <div className={`mt-4 lg:mt-0 lg:col-span-7 grid lg:flex lg:flex-col gap-4 ${secondaryPosts.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2"}`}>
            {secondaryPosts.map((post) => (
              <HeroSecondary key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}