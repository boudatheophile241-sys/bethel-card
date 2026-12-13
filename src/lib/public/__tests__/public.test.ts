import { describe, expect, it } from 'vitest'
import { buildVCard, vcardFilename } from '../vcard'
import { formatPhone, quoteMessage, safeHttps, telLink, whatsappLink } from '../links'
import { hoursLines, openStatus } from '../hours'

describe('liens', () => {
  it('produit un lien wa.me avec message encodé', () => {
    expect(whatsappLink('+22670000099', 'Bonjour Sahel Énergie, devis : forage.')).toBe(
      'https://wa.me/22670000099?text=Bonjour%20Sahel%20%C3%89nergie%2C%20devis%20%3A%20forage.',
    )
    expect(whatsappLink('+22670000099')).toBe('https://wa.me/22670000099')
  })
  it('nettoie les numéros', () => {
    expect(telLink('+226 70 00 00 99')).toBe('tel:+22670000099')
    expect(formatPhone('+22670000099')).toBe('+226 70 00 00 99')
    expect(formatPhone('+33612345678')).toBe('+33612345678')
  })
  it('refuse tout lien qui n’est pas https', () => {
    expect(safeHttps('https://sahel.bf/')).toBe('https://sahel.bf/')
    expect(safeHttps('http://sahel.bf')).toBeNull()
    expect(safeHttps('javascript:alert(1)')).toBeNull()
    expect(safeHttps('https://user:pass@sahel.bf')).toBeNull()
  })
  it('rédige le message de devis', () => {
    expect(quoteMessage('Sahel', 'Forage')).toBe('Bonjour Sahel, je souhaite un devis pour : Forage.')
  })
})

describe('vCard', () => {
  it('fiche entreprise : CRLF, échappement, entreprise affichée comme telle', () => {
    const card = buildVCard({
      organization: 'Sahel Énergie; Forage, Solaire',
      phones: [
        { number: '+22670000099', type: 'cell' },
        { number: '+22670000099', type: 'work' },
      ],
      email: 'contact@sahel.bf',
      address: 'Wayalghin',
      city: 'Ouagadougou',
    })
    expect(card.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true)
    expect(card).toContain('FN:Sahel Énergie\\; Forage\\, Solaire')
    expect(card).toContain('X-ABShowAs:COMPANY')
    expect(card.match(/TEL;/g)).toHaveLength(1)
    expect(card).toContain('ADR;TYPE=WORK:;;Wayalghin;Ouagadougou;;;Burkina Faso')
    expect(card.endsWith('END:VCARD\r\n')).toBe(true)
    expect(card.replace(/\r\n/g, '')).not.toMatch(/\n/)
  })
  it('fiche personne : N et FN, lignes pliées à 75 octets', () => {
    const card = buildVCard({ firstName: 'Aminata', lastName: 'Kaboré', organization: 'Sahel', note: 'é'.repeat(100) })
    expect(card).toContain('N:Kaboré;Aminata;;;')
    expect(card).toContain('FN:Aminata Kaboré')
    for (const line of card.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
  it('nom de fichier ASCII', () => {
    expect(vcardFilename('Sahel Énergie')).toBe('Sahel-Energie.vcf')
    expect(vcardFilename('***')).toBe('contact.vcf')
  })
})

describe('horaires', () => {
  const weekly = { mode: 'weekly' as const, days: { mon: [['08:00', '12:00'], ['14:00', '18:00']] as [string, string][], sat: [['08:30', '13:00']] as [string, string][] } }
  it('24 h/24', () => {
    expect(openStatus({ mode: 'always' }, new Date())).toEqual({ open: true, label: 'Ouvert 24 h/24, 7 j/7' })
  })
  it('ouvert, pause, fermé (heure de Ouagadougou = UTC)', () => {
    // 2026-12-14 est un lundi.
    expect(openStatus(weekly, new Date('2026-12-14T09:00:00Z'))).toEqual({ open: true, label: 'Ouvert maintenant · ferme à 12 h' })
    expect(openStatus(weekly, new Date('2026-12-14T12:30:00Z'))).toEqual({ open: false, label: 'Fermé · ouvre à 14 h' })
    expect(openStatus(weekly, new Date('2026-12-14T19:00:00Z'))).toEqual({ open: false, label: 'Fermé · ouvre samedi à 8 h 30' })
    expect(openStatus(weekly, new Date('2026-12-18T19:00:00Z'))).toEqual({ open: false, label: 'Fermé · ouvre demain à 8 h 30' })
  })
  it('lignes d’affichage', () => {
    expect(hoursLines(weekly)[0]).toBe('Lundi : 8 h – 12 h, 14 h – 18 h')
    expect(hoursLines(weekly)[1]).toBe('Mardi : fermé')
  })
})
