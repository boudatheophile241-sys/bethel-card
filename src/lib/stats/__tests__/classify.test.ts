import { describe, expect, it } from 'vitest'
import { deviceClass, isBot, linkEvent } from '../classify'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
const TABLET = 'Mozilla/5.0 (Linux; Android 13; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'

describe('robots et aperçus de liens', () => {
  it.each([
    'WhatsApp/2.23.20.0 A',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'TelegramBot (like TwitterBot)',
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
    'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/126.0 Safari/537.36',
    'curl/8.4.0',
    '',
  ])('écarte « %s »', (ua) => expect(isBot(ua)).toBe(true))

  it('garde les vrais navigateurs', () => {
    for (const ua of [IPHONE, ANDROID, TABLET, DESKTOP]) expect(isBot(ua)).toBe(false)
    expect(isBot(null)).toBe(true)
  })
})

describe('type d’appareil', () => {
  it('distingue téléphone, tablette et ordinateur', () => {
    expect(deviceClass(IPHONE)).toBe('mobile')
    expect(deviceClass(ANDROID)).toBe('mobile')
    expect(deviceClass(TABLET)).toBe('tablet')
    expect(deviceClass(DESKTOP)).toBe('desktop')
  })
})

describe('interactions reconnues', () => {
  const o = 'https://bethelcard.com'
  it('classe les liens de la page', () => {
    expect(linkEvent('https://wa.me/22670112233?text=x', o)?.event).toBe('click_whatsapp')
    expect(linkEvent('tel:+22670112233', o)?.event).toBe('click_call')
    expect(linkEvent('mailto:a@b.bf', o)?.event).toBe('click_email')
    expect(linkEvent('/agm-energie/contact.vcf', o)?.event).toBe('vcard_download')
    expect(linkEvent('/agm-energie/devis?service=x', o)?.event).toBe('quote_form_open')
    expect(linkEvent('https://agm.bf/catalogue', o)).toEqual({ event: 'click_website', target: 'agm.bf' })
  })
  it('ignore la navigation interne', () => {
    expect(linkEvent('/agm-energie/realisations', o)).toBeNull()
    expect(linkEvent('/', o)).toBeNull()
  })
})
