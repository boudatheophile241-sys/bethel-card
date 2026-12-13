import type { CSSProperties } from 'react'
import { DEFAULT_PAGE_DOCUMENT } from './defaults'
import { ACCENT_PRESETS, accentColor, type Theme } from './schema'

// Application du thème (studio-v1 § 4). Les droits de l'offre sont appliqués
// au rendu : un thème enregistré avec une offre supérieure revient aux
// réglages permis, sans être effacé (il réapparaît si l'offre le permet).

export type ThemeRights = { themeLevel: 'none' | 'basic' | 'advanced' | 'brand'; removeBranding: boolean }

export function themeForRights(theme: Theme, rights: ThemeRights): Theme {
  const base = DEFAULT_PAGE_DOCUMENT.theme
  const advanced = rights.themeLevel === 'advanced' || rights.themeLevel === 'brand'
  const accent = advanced || theme.accent in ACCENT_PRESETS ? theme.accent : base.accent
  return {
    ...(advanced ? theme : base),
    accent,
    branding: rights.removeBranding ? theme.branding : true,
  }
}

export function mix(hex: string, other: string, weight: number): string {
  const a = Number.parseInt(hex.slice(1), 16)
  const b = Number.parseInt(other.slice(1), 16)
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - weight) + ((b >> shift) & 255) * weight)
  return `#${[16, 8, 0].map((s) => channel(s).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

// Polices de titre (le texte reste en Inter). Auto-hébergées, voir app/layout.tsx.
const FONTS: Record<Theme['fontPair'], string | null> = {
  moderne: null,
  institutionnel: 'var(--font-merriweather), Georgia, serif',
  sobre: 'var(--font-dm-sans), ui-sans-serif, system-ui, sans-serif',
}

// Coins : remplace les rayons des utilitaires rounded-xl, -2xl et -3xl.
const RADII: Record<Theme['radius'], [string, string, string] | null> = {
  arrondi: null,
  doux: ['0.5rem', '0.625rem', '0.875rem'],
  droit: ['0.25rem', '0.25rem', '0.375rem'],
}

// Espace entre les sections.
const SECTION_GAP: Record<Theme['density'], string | null> = { aeree: '3rem', standard: null, compacte: '1.25rem' }

const NUIT = '#0A1F17'

/** Couleurs du fond sombre (Nuit) : textes clairs, cartes un ton au-dessus. */
export const DARK_SURFACE = {
  neige: NUIT,
  carte: '#11291F',
  encre: '#EAF2EE',
  ardoise: '#A8BBB2',
  bordure: '#23423A',
  champ: '#3B5B51',
  doux: '#17362C',
} as const

/**
 * Couleur principale réellement affichée. Sur fond sombre, la couleur Nuit
 * se confondrait avec le fond : on revient au vert Bethel.
 */
export function displayedAccent(theme: Theme): string {
  const accent = accentColor(theme.accent)
  return theme.surface === 'sombre' && accent === NUIT ? ACCENT_PRESETS.vert : accent
}

/**
 * Teinte de l'accent pour les textes et liens : foncée sur fond clair,
 * claire sur fond sombre (la « menthe » de chaque couleur).
 */
export function accentText(theme: Theme): string {
  const accent = displayedAccent(theme)
  return theme.surface === 'sombre' ? mix(accent, '#FFFFFF', 0.62) : mix(accent, '#000000', 0.25)
}

/**
 * Variables CSS de la page. La couleur principale remplace le vert Bethel
 * (boutons, liens, accents) ; le fond, la police des titres, les coins et
 * l'espacement suivent le thème. Rien n'est renvoyé pour le thème par défaut.
 */
export function themeStyle(theme: Theme): CSSProperties | undefined {
  const accent = displayedAccent(theme)
  const vars: Record<string, string> = {}

  if (theme.surface === 'sombre') {
    for (const [name, value] of Object.entries(DARK_SURFACE)) vars[`--color-${name}`] = value
    Object.assign(vars, {
      '--color-vert': accent,
      '--color-vert-profond': accentText(theme),
      '--color-brume': mix(accent, NUIT, 0.7),
    })
  } else {
    if (theme.surface === 'blanc') Object.assign(vars, { '--color-neige': '#FFFFFF', '--color-carte': '#F5F7F6' })
    if (accent !== ACCENT_PRESETS.vert) {
      Object.assign(vars, {
        '--color-vert': accent,
        '--color-vert-profond': accentText(theme),
        '--color-brume': mix(accent, '#FFFFFF', 0.86),
      })
    }
  }

  const font = FONTS[theme.fontPair]
  if (font) vars['--font-titre'] = font
  const radii = RADII[theme.radius]
  if (radii) [vars['--radius-xl'], vars['--radius-2xl'], vars['--radius-3xl']] = radii
  const gap = SECTION_GAP[theme.density]
  if (gap) vars['--section-gap'] = gap

  return Object.keys(vars).length ? (vars as CSSProperties) : undefined
}
