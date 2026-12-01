import type { Metadata, Viewport } from "next";
import "@fontsource-variable/instrument-sans";
import Sparks from "@/components/bits/site/Sparks";
import "@/styles/site.css";
import SiteHeader from "@/components/ui/SiteHeader";
import StageMount from "@/components/exposure/StageMount";
import Shutter from "@/components/ui/Shutter";
import Analytics from "@/components/Analytics";
import CommandMenu from "@/components/ui/CommandMenu";
import Keys from "@/components/ui/Keys";
import Aperture from "@/components/ui/Aperture";
import SaverNote from "@/components/ui/SaverNote";
import ServiceWorker from "@/components/ServiceWorker";
import { identity } from "@/content/site";

export const metadata: Metadata = {
  metadataBase: new URL(identity.site),
  title: { default: "Heet Shah, long exposures of things I build", template: "%s | Heet Shah" },
  description:
    "Heet Shah's work as a series of night exposures drawn in light: agentic AI at IBM, repo-ai, Lumos AI, SyncSpec and more. Every project is also a plain page.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
  alternates: { canonical: "/" },
  twitter: { card: "summary_large_image" },
  openGraph: { type: "website", siteName: "Heet Shah", title: "Heet Shah, long exposures of things I build", description: "Heet Shah's work as a series of night exposures drawn in light: agentic AI at IBM, repo-ai, Lumos AI, SyncSpec and more.", images: [{ url: "/media/og-exposure.jpg", width: 1200, height: 630, alt: "The name Heet Shah written in light over wet asphalt at night." }] },
};

export const viewport: Viewport = { themeColor: "#03050b", width: "device-width", initialScale: 1, colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "var d=document.documentElement;d.classList.add('js');var s=false;try{var c=navigator.connection;s=((c&&c.saveData)||matchMedia('(prefers-reduced-data: reduce)').matches)&&localStorage.getItem('exposure-3d')!=='1'}catch(e){}if(s){d.dataset.saver='1';d.dataset.gl='failed'}else if('WebGL2RenderingContext' in window)d.dataset.gl='loading';else d.dataset.gl='failed';",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Person",
              name: identity.name,
              url: identity.site,
              email: `mailto:${identity.email}`,
              jobTitle: "Software Developer",
              worksFor: { "@type": "Organization", name: "IBM" },
              alumniOf: { "@type": "CollegeOrUniversity", name: "Georgia Institute of Technology" },
              address: { "@type": "PostalAddress", addressLocality: "San Jose", addressRegion: "CA", addressCountry: "US" },
              sameAs: [identity.github.href, identity.linkedin.href],
            }),
          }}
        />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <StageMount />
        <Aperture />
        <SiteHeader />
        <main id="main">
          <Sparks>{children}</Sparks>
        </main>
        <SaverNote />
        <Shutter />
        <Analytics />
        <ServiceWorker />
        <CommandMenu />
        <Keys />
      </body>
    </html>
  );
}
