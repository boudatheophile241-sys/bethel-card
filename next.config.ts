import type { NextConfig } from "next";

// Une adresse Supabase absente ou mal saisie ne doit pas casser le build :
// les images distantes sont alors simplement refusées.
function supabaseMediaPattern(): URL[] {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base || !URL.canParse(base)) return []
  return [new URL(`${base.replace(/\/$/, '')}/storage/v1/object/public/public-media/**`)]
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Images des pages publiques : uniquement le dossier public du stockage Supabase.
    // Déjà réduites en WebP à l'envoi ; next/image fournit en plus des tailles
    // adaptées à chaque écran (3G).
    remotePatterns: supabaseMediaPattern(),
    formats: ['image/avif', 'image/webp'],
  },
  experimental: {
    // Styles dans le HTML : un aller-retour réseau de moins avant l’affichage
    // (300 ms ou plus en 3G ; ADR 0014).
    inlineCss: true,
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
