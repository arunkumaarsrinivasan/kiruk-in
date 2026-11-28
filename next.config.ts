import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

if (process.env.NODE_ENV === "development") {
  const filteredCodes = new Set(["DEP0040"]);
  const filteredTerms = ["punycode"];

  process.on("warning", (warning) => {
    const message = warning?.message ?? "";
    const warningCode = (warning as NodeJS.ErrnoException)?.code ?? "";
    const shouldFilter =
      filteredCodes.has(warningCode) ||
      filteredTerms.some((term) => message.includes(term));

    if (!shouldFilter) {
      console.warn(warning);
    }
  });
}

const nextConfig: NextConfig = {
  serverExternalPackages: ["punycode"],

  // /notebook renders per request (?q=) and lists the eye skills from .claude/skills;
  // make sure the deployed function carries those files.
  outputFileTracingIncludes: {
    "/notebook": ["./.claude/skills/eye-*/SKILL.md"],
  },

  // Image optimization (remotePatterns for Notion file URLs + common CDNs)
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: [
      { protocol: "https", hostname: "**.amazonaws.com", pathname: "/**" },
      { protocol: "https", hostname: "**.notion.so", pathname: "/**" },
      { protocol: "https", hostname: "notion.so", pathname: "/**" },
      { protocol: "https", hostname: "www.notion.so", pathname: "/**" },
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "win98icons.alexmeub.com", pathname: "/**" },
    ],
  },

  // Compression
  compress: true,
  
  async redirects() {
    return [
      { source: "/blog", destination: "/notebook", permanent: true },
      { source: "/blog/:slug", destination: "/notebook/:slug", permanent: true },
      { source: "/notes", destination: "/notebook", permanent: true },
      { source: "/notes/:slug", destination: "/notebook/:slug", permanent: true },
      { source: "/studio", destination: "/desk", permanent: true },
      {
        source: "/studio/edit/:collection/:slug",
        destination: "/desk/edit/:collection/:slug",
        permanent: true,
      },
      { source: "/studio/preview", destination: "/desk/preview", permanent: true },
      { source: "/blogism", destination: "/desk", permanent: true },
      {
        source: "/blogism/edit/:collection/:slug",
        destination: "/desk/edit/:collection/:slug",
        permanent: true,
      },
      { source: "/blogism/preview", destination: "/desk/preview", permanent: true },
      { source: "/case-studies", destination: "/work", permanent: true },
      { source: "/case-studies/:id", destination: "/work/:id", permanent: true },
      { source: "/portfolio", destination: "/work#deck", permanent: true },
    ];
  },

  // Experimental features for better performance
  experimental: {
    optimizePackageImports: [
      "framer-motion",
      "lucide-react",
      "phosphor-react",
      "@hackernoon/pixel-icon-library",
    ],
  },
};

// The Link Previews tool (/link-previews) and its endpoints write files into
// the repo, so they exist only on the dev server: their files are named
// `*.dev.tsx` / `*.dev.ts`, an extension no other phase looks for.
export default function config(phase: string): NextConfig {
  return {
    ...nextConfig,
    pageExtensions:
      phase === PHASE_DEVELOPMENT_SERVER
        ? ["dev.tsx", "dev.ts", "tsx", "ts", "jsx", "js"]
        : ["tsx", "ts", "jsx", "js"],
  };
}
