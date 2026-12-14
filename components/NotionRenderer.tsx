"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { NotionBlock, NotionRichText } from "@/lib/notion";
import AdSense from "./AdSense";
import { Check, Copy, ArrowUpRight } from "lucide-react";

export interface RelatedPostLink {
  slug: string;
  title: string;
}

interface NotionRendererProps {
  blocks: NotionBlock[];
  insertInArticleAd?: boolean;
  allPosts?: RelatedPostLink[];
  postTitle?: string;
}

interface RenderRichTextProps {
  richText: NotionRichText[];
}

function normalizeHref(href: string): { url: string; isInternal: boolean } {
  const pixnetMatch = href.match(/pixnet\.net\/blog\/posts?\/(\d+)/);
  if (pixnetMatch && pixnetMatch[1]) {
    return { url: `/posts/${pixnetMatch[1]}`, isInternal: true };
  }
  if (href.startsWith("/")) {
    return { url: href, isInternal: true };
  }
  return { url: href, isInternal: false };
}

function renderTextWithSocialLinks(rawText: string): React.ReactNode {
  const tokenRegex =
    /((?:喜歡的朋友[^\n]*?【影視戴爾瑞】[^\n]*)|(?:更多影視[^\n]*?【影視戴爾瑞】[^\n]*))/g;

  const segments = rawText.split(tokenRegex);
  if (segments.length === 1) return rawText;

  return segments.map((seg, i) => {
    if (!seg) return null;

    if (
      seg.includes("【影視戴爾瑞】") &&
      (seg.includes("FB") || seg.includes("Facebook") || seg.includes("一個讚"))
    ) {
      const [before, ...after] = seg.split("【影視戴爾瑞】");
      return (
        <React.Fragment key={i}>
          {before}
          <a
            href="https://www.facebook.com/bohsuanmoviediary"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-blue-600 underline underline-offset-4 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
          >
            【影視戴爾瑞】
          </a>
          {after.join("【影視戴爾瑞】")}
        </React.Fragment>
      );
    }

    if (
      seg.includes("【影視戴爾瑞】") &&
      (seg.includes("IG") ||
        seg.includes("Instagram") ||
        seg.includes("Instargram"))
    ) {
      const [before, ...after] = seg.split("【影視戴爾瑞】");
      return (
        <React.Fragment key={i}>
          {before}
          <a
            href="https://www.instagram.com/bh_moviediary"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-pink-600 underline underline-offset-4 hover:text-pink-700 dark:text-pink-400 dark:hover:text-pink-300 transition-colors"
          >
            【影視戴爾瑞】
          </a>
          {after.join("【影視戴爾瑞】")}
        </React.Fragment>
      );
    }

    return <React.Fragment key={i}>{seg}</React.Fragment>;
  });
}

export function RenderRichText(props: RenderRichTextProps) {
  const richText = props.richText;
  if (!richText || richText.length === 0) return null;

  return (
    <React.Fragment>
      {richText.map((item, idx) => {
        const { text, annotations, href } = item;
        if (!text) return null;

        let content: React.ReactNode = text.content;

        if (!href && typeof content === "string") {
          content = renderTextWithSocialLinks(content);
        }

        if (annotations?.bold) {
          content = <strong key={`b-${idx}`}>{content}</strong>;
        }
        if (annotations?.italic) {
          content = <em key={`i-${idx}`}>{content}</em>;
        }
        if (annotations?.strikethrough) {
          content = <s key={`s-${idx}`}>{content}</s>;
        }
        if (annotations?.underline) {
          content = <u key={`u-${idx}`}>{content}</u>;
        }
        if (annotations?.code) {
          content = (
            <code
              key={`c-${idx}`}
              className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-sm text-pink-600 dark:bg-slate-800 dark:text-pink-400"
            >
              {content}
            </code>
          );
        }

        if (href) {
          const { url, isInternal } = normalizeHref(href);
          if (isInternal) {
            content = (
              <Link
                key={`a-${idx}`}
                href={url}
                className="text-amber-600 underline underline-offset-4 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300 transition-colors"
              >
                {content}
              </Link>
            );
          } else {
            content = (
              <a
                key={`a-${idx}`}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-600 underline underline-offset-4 hover:text-amber-700 dark:text-amber-400 dark:hover:text-amber-300 transition-colors"
              >
                {content}
              </a>
            );
          }
        }

        return <React.Fragment key={idx}>{content}</React.Fragment>;
      })}
    </React.Fragment>
  );
}

/**
 * 判斷是否為《作品名》(English Title, 2021) 這類置中作品資訊標題行
 */
function isCenteredWorkCaptionLine(plainText: string): boolean {
  const trimmed = plainText.trim();
  if (!trimmed.startsWith("《") || !trimmed.includes("》")) return false;
  if (trimmed.length > 90) return false;
  if (/[。！？!?]/.test(trimmed)) return false;
  return true;
}

/**
 * 判斷是否為文末 FB / IG 社群按讚推廣單行句子（手機版自動縮小字體以維持不折行）
 */
function isSocialPromoLine(plainText: string): boolean {
  const trimmed = plainText.trim();
  return (
    trimmed.includes("【影視戴爾瑞】") &&
    (trimmed.startsWith("喜歡的朋友") || trimmed.startsWith("更多影視"))
  );
}

/**
 * 從 Notion 區塊中找出第一個《作品名》標題行，作為內文圖片 Alt 的作品名來源。
 * 若找不到，Alt 改用「影視戴爾瑞影評內文劇照 N」，不憑空編造圖片內容。
 */
function extractWorkTitleFromBlocks(blocks: NotionBlock[]): string {
  for (const block of blocks) {
    const richText = (block as any)[block.type]?.rich_text;
    if (!Array.isArray(richText)) continue;
    const text = richText
      .map((r: any) => r?.plain_text || "")
      .join("")
      .trim();
    const match = text.match(/《([^》]+)》/);
    if (match) return match[1].trim();
  }
  return "";
}

function findMatchedRelatedPost(
  plainText: string,
  allPosts?: RelatedPostLink[]
): RelatedPostLink | null {
  if (!allPosts || allPosts.length === 0) return null;

  const trimmed = plainText.trim();
  const isRecommendationLine =
    trimmed.startsWith("｜") ||
    trimmed.startsWith("|") ||
    trimmed.startsWith("影評｜") ||
    trimmed.startsWith("影集說大話") ||
    trimmed.startsWith("電影日記簿");

  if (!isRecommendationLine) return null;

  const workMatch = trimmed.match(/《([^》]+)》/);
  if (workMatch && workMatch[1]) {
    const workName = workMatch[1].trim();
    const byWork = allPosts.find((p) => p.title.includes(`《${workName}》`));
    if (byWork) return byWork;
  }

  const cleanTarget = trimmed.replace(/^影評\s*[｜|]\s*/, "").trim();
  if (cleanTarget.length >= 6) {
    const byTitle = allPosts.find(
      (p) => p.title.includes(cleanTarget) || cleanTarget.includes(p.title)
    );
    if (byTitle) return byTitle;
  }

  return null;
}

function CodeBlock({ block }: { block: any }) {
  const [copied, setCopied] = useState(false);
  const code = block.code?.rich_text?.[0]?.plain_text || "";
  const language = block.code?.language || "text";

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative my-6 overflow-hidden rounded-xl bg-slate-900 border border-slate-800 text-slate-100 font-mono text-sm">
      <div className="flex items-center justify-between bg-slate-800/80 px-4 py-2 text-xs text-slate-400 border-b border-slate-700/60">
        <span className="uppercase tracking-wide">{language}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 rounded bg-slate-700 px-2 py-1 text-slate-300 hover:bg-slate-600 hover:text-white transition-all"
        >
          {copied ? (
            <React.Fragment>
              <Check className="h-3.5 w-3.5 text-green-400" />
              <span>已複製</span>
            </React.Fragment>
          ) : (
            <React.Fragment>
              <Copy className="h-3.5 w-3.5" />
              <span>複製</span>
            </React.Fragment>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * 全站插圖統一寬度、左右兩邊對齊且置中（高度依圖片比例自然延伸）
 * 移除捲動時較耗重繪的模糊與縮放特效，加快內文劇照渲染速度
 *
 * Alt 文字：優先用 Notion 圖片說明（caption），否則用文章作品名＋圖片位置編號，
 * 例如「《俠盜獵車手 VI》內文劇照 1」；不再全部用同一句通用文字，也不憑空描述圖片內容。
 */
function ImageBlock({
  block,
  postTitle,
  imageIndex,
}: {
  block: any;
  postTitle?: string;
  imageIndex?: number;
}) {
  const image = block.image;
  let src = "";
  if (image?.type === "external") {
    src = image.external?.url || "";
  } else if (image?.type === "file") {
    src = image.file?.url || "";
  }

  const caption = Array.isArray(image?.caption)
    ? image.caption.map((c: any) => c?.plain_text || "").join("").trim()
    : "";

  if (!src) return null;

  const cleanTitle = (postTitle || "").replace(/[《》]/g, "").trim();
  const fallbackAlt = cleanTitle
    ? `《${cleanTitle}》內文劇照${imageIndex ? ` ${imageIndex}` : ""}`
    : `影視戴爾瑞影評內文劇照${imageIndex ? ` ${imageIndex}` : ""}`;
  const alt = caption ? (cleanTitle ? `《${cleanTitle}》：${caption}` : caption) : fallbackAlt;

  const isFirst = imageIndex === 1;
  // 與 next.config.mjs images.remotePatterns 同步；未在白名單的網域 fallback 原生 img，避免 next/image 直接報錯
  const OPTIMIZABLE_HOSTS = [
    "i.ibb.co",
    "prod-files-secure.s3.us-west-2.amazonaws.com",
    "s3.us-west-2.amazonaws.com",
    "images.unsplash.com",
    "res.cloudinary.com",
    "i.imgur.com",
    "pic.pimg.tw",
    "upload.wikimedia.org",
    "i.ytimg.com",
    "www.panavision.com",
    "mickeyvisit.com",
    "d23.com",
    "tvseriesfinale.com",
    "www.slashfilm.com",
    "thewaltdisneycompany.com",
    "static1.srcdn.com",
    "www.fwweekly.com",
  ];
  let canOptimize = src.startsWith("/");
  try {
    const host = new URL(src).hostname;
    canOptimize =
      OPTIMIZABLE_HOSTS.includes(host) || host.endsWith(".pixnet.net");
  } catch {}

  return (
    <figure className="my-6 flex flex-col items-center">
      <div
        className={`mx-auto w-full overflow-hidden rounded-2xl ${
          isFirst ? "max-w-[330px] sm:max-w-[460px]" : "max-w-[330px] sm:max-w-[640px]"
        }`}
      >
        {canOptimize ? (
          <Image
            src={src}
            alt={alt}
            width={1280}
            height={960}
            sizes={isFirst ? "(max-width: 640px) 330px, 460px" : "(max-width: 640px) 330px, 640px"}
            loading={isFirst ? "eager" : "lazy"}
            fetchPriority={isFirst ? "high" : undefined}
            className="w-full h-auto rounded-2xl"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={alt}
            loading={isFirst ? "eager" : "lazy"}
            decoding="async"
            className="w-full h-auto rounded-2xl"
          />
        )}
      </div>
      {caption && (
        <figcaption className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export default function NotionRenderer({
  blocks,
  insertInArticleAd = true,
  allPosts = [],
  postTitle,
}: NotionRendererProps) {
  if (!blocks || blocks.length === 0) {
    return <p className="text-slate-500">此文章尚無內文。</p>;
  }

  const workTitle = (postTitle || "").trim() || extractWorkTitleFromBlocks(blocks);
  let imageIndex = 0;

  const targetAdIndex = Math.min(
    Math.max(3, Math.floor(blocks.length * 0.35)),
    blocks.length - 2
  );

  const renderedElements: React.ReactNode[] = [];

  let listBuffer: {
    type: "bulleted_list_item" | "numbered_list_item";
    items: any[];
  } | null = null;

  const flushListBuffer = () => {
    if (!listBuffer) return;
    const ListTag = listBuffer.type === "bulleted_list_item" ? "ul" : "ol";
    const listClass =
      listBuffer.type === "bulleted_list_item"
        ? "list-disc list-outside pl-6 my-4 space-y-1.5 text-[18px] text-slate-700 dark:text-slate-300 leading-[1.88]"
        : "list-decimal list-outside pl-6 my-4 space-y-1.5 text-[18px] text-slate-700 dark:text-slate-300 leading-[1.88]";

    renderedElements.push(
      <ListTag key={`list-${renderedElements.length}`} className={listClass}>
        {listBuffer.items.map((item, i) => (
          <li key={i} className="whitespace-pre-line">
            <RenderRichText richText={item[item.type]?.rich_text} />
          </li>
        ))}
      </ListTag>
    );
    listBuffer = null;
  };

  blocks.forEach((block, idx) => {
    const type = block.type;

    if (type === "bulleted_list_item" || type === "numbered_list_item") {
      if (!listBuffer || listBuffer.type !== type) {
        flushListBuffer();
        listBuffer = { type, items: [block] };
      } else {
        listBuffer.items.push(block);
      }
      return;
    } else {
      flushListBuffer();
    }

    if (insertInArticleAd && idx === targetAdIndex) {
      renderedElements.push(
        <AdSense key="in-article-ad-slot" slotType="in-content" />
      );
    }

    switch (type) {
      case "paragraph": {
        const richText = block.paragraph?.rich_text;
        if (!richText || richText.length === 0) {
          renderedElements.push(<div key={block.id} className="h-4" />);
          return;
        }

        const plainText = richText
          .map((r: NotionRichText) => r.text?.content || "")
          .join("");
        const hasExistingLink = richText.some((r: NotionRichText) =>
          Boolean(r.href || r.text?.link?.url)
        );

        if (!hasExistingLink) {
          const matchedPost = findMatchedRelatedPost(plainText, allPosts);
          if (matchedPost) {
            renderedElements.push(
              <p key={block.id} className="my-3 whitespace-pre-line text-[18px]">
                <Link
                  href={`/posts/${matchedPost.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-amber-700 underline decoration-amber-400/70 underline-offset-4 hover:text-amber-600 dark:text-amber-400 dark:hover:text-amber-300 transition-colors"
                >
                  <span>{plainText.trim()}</span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 opacity-75" />
                </Link>
              </p>
            );
            break;
          }
        }

        if (isCenteredWorkCaptionLine(plainText)) {
          renderedElements.push(
            <p
              key={block.id}
              className="mt-3 mb-7 text-center font-serif text-[clamp(0.78rem,3.6vw,1.125rem)] sm:text-lg font-bold tracking-tight text-slate-800 dark:text-slate-200 sm:whitespace-normal whitespace-nowrap"
            >
              <RenderRichText richText={richText} />
            </p>
          );
          break;
        }

        if (isSocialPromoLine(plainText)) {
          renderedElements.push(
            <p
              key={block.id}
              className="my-4 text-[clamp(0.8rem,3.65vw,1.125rem)] sm:text-[18px] leading-[1.88] text-slate-700 dark:text-slate-300 sm:whitespace-pre-line whitespace-nowrap"
            >
              <RenderRichText richText={richText} />
            </p>
          );
          break;
        }

        renderedElements.push(
          <p
            key={block.id}
            className="my-5 whitespace-pre-line text-[18px] leading-[1.88] text-slate-700 dark:text-slate-300"
          >
            <RenderRichText richText={richText} />
          </p>
        );
        break;
      }

      case "heading_1":
      case "heading_2": {
        const richText = block[type]?.rich_text;
        const text =
          richText?.map((r: NotionRichText) => r.text?.content || "").join("") ||
          "";
        const isCenteredTitle = isCenteredWorkCaptionLine(text);

        renderedElements.push(
          <h2
            key={block.id}
            id={text ? encodeURIComponent(text) : undefined}
            className={`mt-11 mb-4 font-serif font-bold tracking-tight text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 pb-2 ${
              isCenteredTitle
                ? "text-center text-[clamp(0.8rem,3.6vw,1.5rem)] sm:text-2xl md:text-[26px] sm:whitespace-normal whitespace-nowrap"
                : "text-xl sm:text-2xl md:text-[26px] break-words"
            }`}
          >
            <RenderRichText richText={richText} />
          </h2>
        );
        break;
      }

      case "heading_3": {
        const richText = block.heading_3?.rich_text;
        const text =
          richText?.map((r: NotionRichText) => r.text?.content || "").join("") ||
          "";
        const isCenteredTitle = isCenteredWorkCaptionLine(text);

        renderedElements.push(
          <h3
            key={block.id}
            id={text ? encodeURIComponent(text) : undefined}
            className={`mt-8 mb-3.5 font-serif font-semibold tracking-tight text-slate-800 dark:text-slate-200 ${
              isCenteredTitle
                ? "text-center text-[clamp(0.78rem,3.6vw,1.35rem)] sm:text-xl md:text-2xl sm:whitespace-normal whitespace-nowrap"
                : "text-lg sm:text-xl md:text-2xl break-words"
            }`}
          >
            <RenderRichText richText={richText} />
          </h3>
        );
        break;
      }

      case "quote": {
        renderedElements.push(
          <blockquote
            key={block.id}
            className="my-6 whitespace-pre-line border-l-4 border-amber-500 bg-amber-50/40 p-4 rounded-r-xl italic text-[18px] text-slate-700 dark:bg-amber-950/20 dark:border-amber-400 dark:text-slate-300 font-serif"
          >
            <RenderRichText richText={block.quote?.rich_text} />
          </blockquote>
        );
        break;
      }

      case "code": {
        renderedElements.push(<CodeBlock key={block.id} block={block} />);
        break;
      }

      case "image": {
        imageIndex += 1;
        renderedElements.push(
          <ImageBlock
            key={block.id}
            block={block}
            postTitle={workTitle}
            imageIndex={imageIndex}
          />
        );
        break;
      }

      case "divider": {
        renderedElements.push(
          <hr
            key={block.id}
            className="my-10 border-slate-200 dark:border-slate-800"
          />
        );
        break;
      }

      case "callout": {
        const icon = block.callout?.icon?.emoji || "💡";
        renderedElements.push(
          <div
            key={block.id}
            className="my-6 flex gap-3.5 rounded-2xl border border-white/60 bg-white/45 p-4 text-[17px] text-slate-800 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
          >
            <span className="text-xl select-none">{icon}</span>
            <div className="flex-1 whitespace-pre-line leading-relaxed">
              <RenderRichText richText={block.callout?.rich_text} />
            </div>
          </div>
        );
        break;
      }

      default:
        break;
    }
  });

  flushListBuffer();

  return <article className="prose-content">{renderedElements}</article>;
}