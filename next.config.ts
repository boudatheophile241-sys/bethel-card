import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Images des pages publiques : uniquement le dossier public du stockage Supabase.
    // Déjà réduites en WebP à l'envoi ; next/image fournit en plus des tailles
    // adaptées à chaque écran (3G).
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-media/**`)]
      : [],
    formats: ['image/avif', 'image/webp'],
  },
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
