import { describe, expect, it } from 'vitest'
import { leadEmail, type ClaimedNotification } from '../email'
import { csvCell } from '../labels'

const base: ClaimedNotification = {
  id: 'n1',
  event: 'lead.received',
  recipient: 'gerant@exemple.bf',
  attempts: 1,
  org_name: 'AGM Énergie',
  org_slug: 'agm-energie',
  service_title: 'Forage',
  lead_id: '11111111-1111-4111-8111-111111111111',
  lead_name: 'Jean Kaboré',
  lead_whatsapp: '+22670112233',
  lead_email: 'jean@exemple.bf',
  lead_locality: 'Koudougou',
  lead_message: 'Forage pour une maison\n<b>urgent</b>',
  lead_created_at: '2026-12-14T09:30:00Z',
  anonymized: false,
}

describe('e-mail de demande', () => {
  it('nouvelle demande : objet, coordonnées, lien de réponse et lien vers l’espace', () => {
    const e = leadEmail(base, 'https://bethelcard.com')
    expect(e.subject).toBe('Nouvelle demande de devis : Forage')
    expect(e.text).toContain('Nom : Jean Kaboré')
    expect(e.text).toContain('WhatsApp : +226 70 11 22 33')
    expect(e.text).toContain('https://wa.me/22670112233?text=')
    expect(e.text).toContain('https://bethelcard.com/espace/demandes/11111111-1111-4111-8111-111111111111')
    expect(e.text).toContain('<b>urgent</b>') // texte brut : rien n'est interprété
    expect(e.replyTo).toBe('jean@exemple.bf')
  })

  it('relance : objet distinct', () => {
    expect(leadEmail({ ...base, event: 'lead.reminder_24h' }, 'https://x.test').subject).toBe(
      'Relance : une demande attend votre réponse depuis 24 h (Forage)',
    )
  })

  it('aucun retour à la ligne dans l’objet', () => {
    expect(leadEmail({ ...base, service_title: 'Forage\r\nBcc: x@y.z' }, 'https://x.test').subject).not.toMatch(/[\r\n]/)
  })

  it('sans e-mail du client : pas d’adresse de réponse', () => {
    expect(leadEmail({ ...base, lead_email: null }, 'https://x.test').replyTo).toBeUndefined()
  })
})

describe('export CSV', () => {
  it('double les guillemets et neutralise les formules', () => {
    expect(csvCell('Dit "oui"')).toBe('"Dit ""oui"""')
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`)
    expect(csvCell('+22670112233')).toBe(`"'+22670112233"`)
    expect(csvCell(null)).toBe('""')
  })
})
