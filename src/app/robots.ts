import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/public/page-data'

// Pages d'entreprise indexables (sauf démonstration ou refus : balise noindex) ;
// espaces privés et fiches contact exclus.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/espace', '/bienvenue', '/auth', '/verifier-email', '/connexion', '/inscription', '/mot-de-passe-oublie', '/reinitialiser-mot-de-passe', '/*/contact.vcf', '/*/*/contact.vcf'],
    },
    host: siteUrl(),
  }
}
