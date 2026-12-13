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
  gallery: { name: 'Galerie', title: 'En images', hint: 'Des photos sans fiche de réalisation : locaux, équipe, produits. 24 au plus.' },
  video: { name: 'Vidéo', title: 'En vidéo', hint: 'Une vidéo YouTube ou Facebook. Elle ne se charge que si le visiteur appuie sur lecture.' },
  documents: { name: 'Documents', title: 'Documents', hint: 'Brochure, catalogue ou plaquette en PDF : 5 au plus, 10 Mo chacun.' },
  text_button: { name: 'Texte et bouton', title: '', hint: 'Un message libre et un bouton : devis, WhatsApp, appel ou lien.' },
  booking: { name: 'Rendez-vous', title: 'Prenez rendez-vous', hint: 'Un bouton vers votre outil de réservation (Calendly, Google Agenda…). Bethel Card ne gère pas d’agenda.' },
}

export const BUTTON_ACTION_OPTIONS = [
  { value: 'quote', label: 'Demander un devis (WhatsApp)' },
  { value: 'whatsapp', label: 'Écrire sur WhatsApp' },
  { value: 'call', label: 'Appeler' },
  { value: 'link', label: 'Ouvrir un lien' },
] as const

export const GALLERY_RATIO_OPTIONS = [
  { value: '4:3', label: 'Paysage (4:3)' },
  { value: '16:9', label: 'Large (16:9)' },
  { value: 'square', label: 'Carré' },
] as const

export const NETWORK_OPTIONS = [
  { value: 'facebook', label: 'Facebook' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'instagram', label: 'Instagram' },
  { value: 'tiktok', label: 'TikTok' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'x', label: 'X' },
] as const

export const ACCENT_LABELS = { vert: 'Vert Bethel', nuit: 'Nuit', bleu: 'Bleu', ocre: 'Ocre', prune: 'Prune' } as const

// Réglages du thème (studio-v1 § 4), dans l'ordre d'affichage.
export const THEME_OPTIONS = {
  surface: {
    label: 'Fond de la page',
    options: [
      { value: 'clair', label: 'Clair', hint: 'Gris très léger, cartes blanches' },
      { value: 'blanc', label: 'Blanc', hint: 'Fond blanc, cartes grises' },
      { value: 'sombre', label: 'Sombre', hint: 'Fond Nuit, textes clairs' },
    ],
  },
  fontPair: {
    label: 'Police des titres',
    options: [
      { value: 'moderne', label: 'Moderne', hint: 'Poppins' },
      { value: 'institutionnel', label: 'Institutionnelle', hint: 'Merriweather, avec empattements' },
      { value: 'sobre', label: 'Sobre', hint: 'DM Sans' },
    ],
  },
  radius: {
    label: 'Coins',
    options: [
      { value: 'arrondi', label: 'Arrondis', hint: '' },
      { value: 'doux', label: 'Légers', hint: '' },
      { value: 'droit', label: 'Droits', hint: '' },
    ],
  },
  density: {
    label: 'Espacement entre les sections',
    options: [
      { value: 'aeree', label: 'Aéré', hint: '' },
      { value: 'standard', label: 'Standard', hint: '' },
      { value: 'compacte', label: 'Compact', hint: '' },
    ],
  },
} as const
