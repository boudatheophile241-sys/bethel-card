import type { BlockType } from './schema'

export const BLOCK_LABELS: Record<BlockType, { name: string; title: string; hint: string }> = {
  header: { name: 'En-tête', title: '', hint: 'Nom, logo, couverture et accroche : modifiables dans « Entreprise ».' },
  actions: { name: 'Barre d’actions', title: '', hint: 'WhatsApp, appel, site ou e-mail, itinéraire et « Enregistrer le contact ».' },
  about: { name: 'Présentation', title: 'Qui sommes-nous', hint: 'Le texte et les chiffres clés se modifient dans « Entreprise ».' },
  services: { name: 'Services', title: 'Nos services', hint: 'Les services publiés de l’écran « Services ».' },
  products: { name: 'Produits', title: 'Nos produits', hint: 'Les produits publiés de l’écran « Produits ».' },
  projects: { name: 'Réalisations', title: 'Nos réalisations', hint: 'Les réalisations publiées de l’écran « Réalisations ».' },
  team: { name: 'Équipe', title: 'Notre équipe', hint: 'Les fiches publiées de l’écran « Équipe ».' },
  quote: { name: 'Demande de devis', title: 'Demander un devis', hint: 'Sur ordinateur, dans la colonne de droite ; sur téléphone, bouton en bas de l’écran.' },
  practical_info: { name: 'Infos pratiques', title: 'Infos pratiques', hint: 'Adresse, horaires, téléphones : modifiables dans « Entreprise ».' },
  social: { name: 'Réseaux sociaux', title: 'Suivez-nous', hint: 'Liens vers vos comptes (adresses https).' },
}

export const NETWORK_OPTIONS = [
  { value: 'facebook', label: 'Facebook' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'x', label: 'X' },
] as const

export const ACCENT_LABELS = { vert: 'Vert Bethel', nuit: 'Nuit', bleu: 'Bleu', ocre: 'Ocre', prune: 'Prune' } as const
