import type { MetadataRoute } from "next";
import { projects } from "@/content/projects";
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://heettshahh.com";
  return [{ url: `${base}/` }, { url: `${base}/work/` }, { url: `${base}/about/` }, { url: `${base}/resume/` }, { url: `${base}/accessibility/` }, ...projects.map((p) => ({ url: `${base}/work/${p.slug}/` }))];
}
