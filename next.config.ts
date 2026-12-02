import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Uncomment the line below to produce a 100% static `out/` bundle
  // (zero Node.js server required; deploy directly to Cloudflare Pages, Nginx, S3, etc.).
  // Note: when `output: "export"` is enabled, `headers()` below should be moved to your CDN/host config.
  // output: "export",

  poweredByHeader: false,
  compress: true,

  // Serve pre-sized PNG/WebP schedule assets directly with zero runtime server image-processing load.
  images: {
    unoptimized: true,
  },

  // Aggressive browser + CDN caching for static schedule images so repeat visits hit the origin server 0 times.
  async headers() {
    const imageCacheHeaders = [
      {
        key: "Cache-Control",
        value: "public, max-age=86400, stale-while-revalidate=604800",
      },
    ];

    return [
      { source: "/bg/:path*", headers: imageCacheHeaders },
      { source: "/img/:path*", headers: imageCacheHeaders },
      { source: "/exam/:path*", headers: imageCacheHeaders },
    ];
  },
};

export default nextConfig;
