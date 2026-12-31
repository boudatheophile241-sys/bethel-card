import QRCode from 'qrcode'
import { ACTION_PATHS, Stroke } from '@/components/public/stroke'
import { siteUrl } from '@/lib/public/page-data'

// Scène du hero : une carte est scannée, la page de l'entreprise s'ouvre, une
// demande arrive. Jouée une seule fois, en CSS (globals.css, « Hero »).
// Sur téléphone, elle est sous l'écran : reveal.tsx la fait démarrer à l'arrivée. Entreprise fictive ; le QR code, lui, est réel et ouvre l'exemple.

const SERVICES = ['Forage de puits', 'Installation solaire', 'Pompage solaire']

export async function HeroScene() {
  const qr = await QRCode.toString(siteUrl('/agm-energie'), { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0A1F17', light: '#0000' } })
  return (
    <div aria-hidden="true" data-scene className="relative mx-auto h-[540px] w-full max-w-[340px] sm:max-w-[440px]">
      <svg viewBox="0 0 400 400" className="absolute left-1/2 top-1/2 w-[150%] -translate-x-1/2 -translate-y-1/2 text-menthe/20" fill="none" stroke="currentColor">
        {[90, 135, 180].map((r) => (
          <circle key={r} cx="200" cy="200" r={r} className="hero-onde" />
        ))}
      </svg>

      {/* Téléphone */}
      <div className="hero-telephone absolute right-0 top-0 w-[248px] rounded-[38px] border-[9px] border-[#1B3A2E] bg-neige p-3 text-encre shadow-[0_40px_80px_rgba(0,0,0,0.45)] sm:right-6 sm:w-[264px]">
        <div className="hero-bloc h-20 rounded-2xl bg-nuit bg-[radial-gradient(120%_110%_at_100%_0%,rgba(94,227,161,0.35),transparent_60%)]" />
        <div className="hero-bloc -mt-8 ml-3 flex h-15 w-15 items-center justify-center rounded-2xl border-4 border-neige bg-vert font-titre font-semibold text-white">SF</div>
        <div className="hero-bloc mt-2 px-1">
          <p className="font-titre text-lg font-semibold leading-tight">Sahel Forage</p>
          <p className="text-xs text-ardoise">Forages et énergie solaire</p>
        </div>
        <div className="hero-bloc mt-3 grid grid-cols-2 gap-2">
          <span className="flex h-10 items-center justify-center rounded-xl bg-whatsapp text-[13px] font-semibold text-whatsapp-texte">WhatsApp</span>
          <span className="hero-appui flex h-10 items-center justify-center rounded-xl bg-vert text-[13px] font-semibold text-white">Devis</span>
        </div>
        <div className="hero-bloc mt-3 flex flex-col gap-2 rounded-2xl bg-white p-3 text-[13px]">
          <span className="font-semibold">Nos services</span>
          {SERVICES.map((s) => (
            <span key={s}>{s}</span>
          ))}
        </div>
        <div className="hero-bloc mt-3 grid grid-cols-3 gap-1.5">
          <span className="h-16 rounded-lg bg-brume" />
          <span className="h-16 rounded-lg bg-[#E9E3D2]" />
          <span className="h-16 rounded-lg bg-[#D5E0EA]" />
        </div>
      </div>

      {/* Carte avec QR code */}
      <div className="hero-carte absolute bottom-4 left-0 w-[164px] rounded-2xl bg-white p-4 text-encre shadow-[0_24px_50px_rgba(0,0,0,0.4)] sm:w-[184px]">
        <div className="relative overflow-hidden">
          <div className="[&_svg]:block [&_svg]:h-auto [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: qr }} />
          <span className="hero-faisceau absolute inset-x-0 top-0 h-10 border-b-2 border-vert bg-gradient-to-b from-transparent to-menthe/50" />
        </div>
        <p className="mt-3 text-center text-[13px] font-semibold leading-tight">
          <span className="lg:hidden">Un QR code</span>
          <span className="hidden lg:inline">Scannez pour voir un exemple</span>
        </p>
      </div>

      {/* Demande reçue */}
      <div className="hero-demande absolute bottom-24 right-0 flex w-[190px] items-center gap-2 rounded-2xl bg-menthe p-2.5 text-nuit shadow-[0_20px_40px_rgba(0,0,0,0.35)] sm:w-[220px]">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-nuit text-menthe">
          <Stroke path={ACTION_PATHS.mail} className="h-[18px] w-[18px]" width={2} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="whitespace-nowrap text-[13px] font-semibold leading-tight">Nouvelle demande</span>
          <span className="text-xs">Forage de puits</span>
        </span>
      </div>
    </div>
  )
}
