import { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/notion";
import { getSiteUrl } from "@/lib/utils";

function toValidDate(rawDate?: string, fallback: Date = new Date("2026-12-01")): Date {
  if (!rawDate) return fallback;
  const parsed = new Date(rawDate);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl().replace(/\/+$/, "");
  const posts = await getAllPosts();

  // lastmod 用 Notion last_edited_time（實際內容更新時間），取不到才 fallback 文章 Date
  const postLastModified = (post: (typeof posts)[number]): Date =>
    toValidDate(post.lastEditedTime, toValidDate(post.date, new Date()));

  const latestPostDate =
    posts.length > 0
      ? new Date(
          Math.max(...posts.map((post) => postLastModified(post).getTime()))
        )
      : new Date();

  const postsEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${siteUrl}/posts/${post.slug}`,
    lastModified: postLastModified(post),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [
    {
      url: siteUrl,
      lastModified: latestPostDate,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/about`,
      lastModified: new Date("2026-12-01"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/top10`,
      lastModified: new Date("2026-12-01"),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${siteUrl}/contact`,
      lastModified: new Date("2026-12-01"),
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: `${siteUrl}/privacy`,
      lastModified: new Date("2026-12-01"),
      changeFrequency: "monthly",
      priority: 0.5,
    },
    ...postsEntries,
  ];
}