import type { Metadata } from "next";

/** Per-page title, description, canonical URL and share preview (an image of that page's scene). */
export function pageMeta(path: string, title: string, description: string, image: string, alt: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", url: path, title, description, images: [{ url: image, width: 1200, height: 630, alt }] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
