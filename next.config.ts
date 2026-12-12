import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Envoi de photos depuis un téléphone (10 Mo par image, jusqu'à 4 à la fois).
    // Chaque image est contrôlée et réduite côté serveur (src/lib/content/images.ts).
    serverActions: { bodySizeLimit: '45mb' },
  },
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
