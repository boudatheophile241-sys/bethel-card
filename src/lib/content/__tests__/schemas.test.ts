import { describe, expect, it } from 'vitest'
import {
  optionalHttpsUrl,
  optionalPhoneBf,
  optionalPriceXof,
  openingHoursSchema,
  parseKeyFigures,
  parseOpeningHours,
  profileSchema,
} from '../schemas'

describe('liens', () => {
  it('accepte https et complète une adresse sans protocole', () => {
    expect(optionalHttpsUrl.parse('https://sahel.bf/contact')).toBe('https://sahel.bf/contact')
    expect(optionalHttpsUrl.parse('sahel-energie.com')).toBe('https://sahel-energie.com')
    expect(optionalHttpsUrl.parse('')).toBeNull()
  })

  it('refuse tout autre protocole et les identifiants dans l’adresse', () => {
    for (const bad of ['http://sahel.bf', 'javascript:alert(1)', 'data:text/html,x', 'https://a:b@sahel.bf', 'ftp://sahel.bf']) {
      expect(optionalHttpsUrl.safeParse(bad).success, bad).toBe(false)
    }
  })
})

describe('numéros et prix', () => {
  it('normalise les numéros burkinabè', () => {
    expect(optionalPhoneBf.parse('70 00 00 99')).toBe('+22670000099')
    expect(optionalPhoneBf.parse('0022676000088')).toBe('+22676000088')
    expect(optionalPhoneBf.parse('')).toBeNull()
    expect(optionalPhoneBf.safeParse('1234').success).toBe(false)
  })

  it('lit un prix en FCFA', () => {
    expect(optionalPriceXof.parse('1 200 000')).toBe(1200000)
    expect(optionalPriceXof.parse('950000 FCFA')).toBe(950000)
    expect(optionalPriceXof.parse('')).toBeNull()
    expect(optionalPriceXof.safeParse('environ un million').success).toBe(false)
  })
})

describe('fiches collaborateurs', () => {
  const base = {
    first_name: 'Aminata',
    last_name: 'Kaboré',
    slug: '',
    job_title: '',
    department_id: '',
    phone: '',
    whatsapp: '',
    email: '',
    bio: '',
    publication_status: 'draft',
  }

  it('fabrique l’adresse de la fiche à partir du nom', () => {
    expect(profileSchema.parse(base).slug).toBe('aminata-kabore')
  })

  it('refuse une adresse réservée', () => {
    expect(profileSchema.safeParse({ ...base, slug: 'devis' }).success).toBe(false)
  })
})

describe('horaires et chiffres clés', () => {
  it('accepte 24 h/24 et des plages par jour', () => {
    const always = new FormData()
    always.set('hours_mode', 'always')
    expect(parseOpeningHours(always).value).toEqual({ mode: 'always' })

    const weekly = new FormData()
    weekly.set('hours_mode', 'weekly')
    weekly.set('day_mon_open', 'on')
    weekly.set('day_mon_from', '08:00')
    weekly.set('day_mon_to', '18:00')
    expect(parseOpeningHours(weekly).value).toEqual({ mode: 'weekly', days: { mon: [['08:00', '18:00']] } })
  })

  it('refuse une fermeture avant l’ouverture et plus de deux plages', () => {
    const wrong = new FormData()
    wrong.set('hours_mode', 'weekly')
    wrong.set('day_tue_open', 'on')
    wrong.set('day_tue_from', '18:00')
    wrong.set('day_tue_to', '08:00')
    expect(parseOpeningHours(wrong).error).toBeDefined()
    const three = { mode: 'weekly', days: { mon: [['08:00', '09:00'], ['10:00', '11:00'], ['12:00', '13:00']] } }
    expect(openingHoursSchema.safeParse(three).success).toBe(false)
  })

  it('lit jusqu’à quatre chiffres clés complets', () => {
    const form = new FormData()
    form.set('figure_0_value', '10 ans')
    form.set('figure_0_label', "d'expérience")
    expect(parseKeyFigures(form).data).toEqual([{ value: '10 ans', label: "d'expérience" }])
    form.set('figure_1_value', '500+')
    expect(parseKeyFigures(form).success).toBe(false)
  })
})
