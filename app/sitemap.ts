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

  const latestPostDate =
    posts.length > 0 ? toValidDate(posts[0].date, new Date()) : new Date();

  const postsEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${siteUrl}/posts/${post.slug}`,
    lastModified: toValidDate(post.date, latestPostDate),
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