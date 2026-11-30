import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pg"],
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/share.jpg",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800" },
          { key: "Content-Type", value: "image/jpeg" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
