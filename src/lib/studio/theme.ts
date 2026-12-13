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

function mix(hex: string, other: string, weight: number): string {
  const a = Number.parseInt(hex.slice(1), 16)
  const b = Number.parseInt(other.slice(1), 16)
  const channel = (shift: number) => Math.round(((a >> shift) & 255) * (1 - weight) + ((b >> shift) & 255) * weight)
  return `#${[16, 8, 0].map((s) => channel(s).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}

/**
 * Variables CSS de la page : la couleur principale remplace le vert Bethel
 * (boutons, liens, accents), avec sa teinte foncée et sa teinte claire.
 */
export function themeStyle(theme: Theme): CSSProperties | undefined {
  const accent = accentColor(theme.accent)
  if (accent === ACCENT_PRESETS.vert) return undefined
  return {
    '--color-vert': accent,
    '--color-vert-profond': mix(accent, '#000000', 0.25),
    '--color-brume': mix(accent, '#FFFFFF', 0.86),
  } as CSSProperties
}
