import 'server-only'
import QRCode from 'qrcode'
import { siteUrl } from '@/lib/public/page-data'
import { supportPath } from './code'

// QR code des supports, généré sur le serveur (aucun service extérieur).
// Correction d'erreur « M » : lisible même un peu abîmé ou sali, sans rendre
// le motif trop dense pour une carte de visite.

const OPTIONS = {
  errorCorrectionLevel: 'M' as const,
  margin: 2,
  color: { dark: '#0A1F17', light: '#FFFFFF' },
}

/** Adresse complète d'un support : celle du QR, ou celle de la puce NFC (?n=1). */
export function supportUrl(code: string, nfc = false): string {
  return siteUrl(supportPath(code, nfc))
}

/** Le domaine du site n'est pas encore le domaine définitif : ne rien imprimer pour un client. */
export function isProvisionalDomain(): boolean {
  const host = new URL(siteUrl('/')).hostname
  return host.endsWith('.vercel.app') || host === 'localhost' || host === '127.0.0.1'
}

export async function qrSvg(code: string): Promise<string> {
  return QRCode.toString(supportUrl(code), { ...OPTIONS, type: 'svg' })
}

export async function qrPng(code: string, width = 1024): Promise<Buffer> {
  return QRCode.toBuffer(supportUrl(code), { ...OPTIONS, type: 'png', width })
}
