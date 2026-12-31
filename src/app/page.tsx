import type { Metadata } from 'next'
import Link from 'next/link'
import { Logo } from '@/components/ui'
import { ACTION_PATHS, Stroke } from '@/components/public/parts'
import { RecoveryForward } from '@/components/recovery-forward'

// Vitrine de Bethel Card (maquette « Accueil »). Page statique, sans script.
// Règle : ne présenter comme disponible que ce qui fonctionne réellement ;
// le reste figure dans « En préparation ».

export const metadata: Metadata = {
  title: { absolute: 'Bethel Card · La page complète de votre entreprise, en un scan' },
  description:
    'Un QR code ouvre la page complète de votre entreprise : services, équipe, réalisations, WhatsApp et appel. Un produit Bethel Digital, Burkina Faso.',
}

const BENEFITS = [
  { n: '01', title: 'Votre entreprise d’abord', text: 'Une page complète : présentation, services, produits et prix, sans créer ni gérer de site web.' },
  { n: '02', title: 'Contact en un geste', text: 'WhatsApp, appel, e-mail et enregistrement du contact dans le téléphone, depuis la même page.' },
  { n: '03', title: 'Votre équipe par service', text: 'Chaque collaborateur a sa fiche, rangée dans son service. Le client trouve la bonne personne.' },
  { n: '04', title: 'Vos réalisations en photos', text: 'Chantiers, installations, projets livrés : montrez ce que vous savez faire, par catégorie.' },
]

const CIRCUIT = [
  { title: 'Un QR code par emplacement', text: 'Carte, kakemono, véhicule, chantier : chaque code a sa propre adresse, qui ne change jamais. Vous changez sa destination sans réimprimer.' },
  { title: 'Des demandes de devis suivies', text: 'Le client décrit son besoin en ligne. La demande arrive dans votre espace, vous répondez sur WhatsApp et vous suivez son avancement.' },
  { title: 'Des résultats mesurés', text: 'Consultations, clics et demandes de votre page. Selon votre offre, vous voyez aussi quel support fonctionne le mieux.' },
]

const COMING = [
  { title: 'Rapport mensuel sur WhatsApp', text: 'Les chiffres du mois, résumés dans un message simple.' },
  { title: 'Alertes par e-mail', text: 'Un e-mail à chaque nouvelle demande, et une relance si elle reste sans réponse 24 h.' },
  { title: 'Modèles par métier', text: 'Forage, solaire, BTP : des pages prêtes à compléter, conçues pour votre secteur.' },
]

const PLANS = [
  { name: 'Starter', price: '3 000', text: 'Pour démarrer avec une page professionnelle et un QR code.', featured: false },
  { name: 'Business', price: '10 000', text: 'Pour développer sa présence et recevoir des demandes de clients.', featured: true },
  { name: 'Enterprise', price: '20 000', text: 'Pour présenter toute une équipe, plusieurs supports et leurs statistiques.', featured: false },
]

const FAQ = [
  ['Mes clients doivent-ils installer une application ?', 'Non. Le QR code ouvre une page web dans le navigateur du téléphone. Rien à installer.'],
  [
    'Que se passe-t-il si je change de numéro ou de service ?',
    'Vous modifiez votre page depuis votre espace. L’adresse reste la même : vos supports imprimés mènent toujours à la bonne version.',
  ],
  ['Comment se passe le paiement ?', 'Directement auprès de Bethel Digital, par Orange Money, Moov Money, virement ou espèces. Votre offre est activée dès réception du paiement.'],
  [
    'Et si mon abonnement expire ?',
    'Votre page reste en ligne en version minimale : nom, téléphone, WhatsApp et enregistrement du contact. Le reste est masqué, jamais supprimé, et réapparaît au renouvellement.',
  ],
  ['Puis-je présenter toute mon équipe ?', 'Oui. Chaque collaborateur a sa fiche, classée par service, avec sa propre page si vous le souhaitez.'],
]

function Check({ className = 'text-vert' }: { className?: string }) {
  return <Stroke path={ACTION_PATHS.check} className={`h-4 w-4 shrink-0 ${className}`} width={2.5} />
}

export default function Home() {
  return (
    <div className="bg-white text-encre">
      <RecoveryForward />
      <header className="border-b border-bordure">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6">
          <Link href="/" aria-label="Bethel Card, accueil" className="flex min-h-11 items-center">
            <Logo />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-7 text-[15px] font-medium md:flex">
            <a href="#fonctionnalites" className="hover:text-vert">Fonctionnalités</a>
            <a href="#offres" className="hover:text-vert">Offres</a>
            <a href="#questions" className="hover:text-vert">Questions</a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-2">
            <Link href="/connexion" className="flex min-h-11 items-center px-3 text-sm font-semibold">
              Connexion
            </Link>
            <Link
              href="/inscription"
              className="hidden min-h-11 items-center rounded-xl border-[1.5px] border-encre px-4 text-sm font-semibold sm:flex"
            >
              Créer ma page
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* ------------------------------------------------------------ accroche */}
        <section className="py-14 sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-12 px-4 sm:px-6">
            <div className="flex min-w-0 flex-[1_1_480px] flex-col gap-6">
              <span className="self-start rounded-full bg-brume px-3 py-1.5 text-[13px] font-semibold text-vert-profond">
                Un produit Bethel Digital
              </span>
              <h1 className="font-titre text-[40px] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
                Un QR code. Toute votre entreprise.
              </h1>
              <p className="max-w-xl text-lg leading-relaxed text-ardoise">
                Bethel Card ne partage pas vos coordonnées. Il présente votre entreprise et vous apporte des demandes de
                clients, mesurées.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/inscription"
                  className="flex h-13 items-center rounded-2xl bg-vert px-6 text-base font-semibold text-white hover:bg-vert-profond"
                >
                  Créer la page de mon entreprise
                </Link>
                <Link
                  href="/agm-energie"
                  className="flex h-13 items-center rounded-2xl border-[1.5px] border-[#C9D4CF] px-6 text-base font-semibold hover:border-encre"
                >
                  Voir un exemple
                </Link>
              </div>
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ardoise">
                <li className="flex items-center gap-1.5"><Check />Rien à installer</li>
                <li className="flex items-center gap-1.5"><Check />Pensé pour WhatsApp</li>
                <li className="flex items-center gap-1.5"><Check />Modifiable sans réimprimer</li>
              </ul>
            </div>
            <div className="flex flex-[1_1_360px] justify-center">
              <PhoneIllustration />
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------ fonctionnalités */}
        <section id="fonctionnalites" className="scroll-mt-4 bg-neige py-16 sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 sm:px-6">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-titre text-3xl font-semibold leading-tight sm:text-[42px]">Bien plus qu’une carte de visite.</h2>
              <p className="text-lg leading-relaxed text-ardoise">
                Le QR code n’est que la porte d’entrée. Derrière, c’est la présentation complète de votre entreprise.
              </p>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {BENEFITS.map((b) => (
                <li key={b.n} className="flex flex-col gap-3 rounded-[20px] border border-bordure bg-white p-6">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brume font-titre font-semibold text-vert">{b.n}</span>
                  <h3 className="text-lg font-semibold">{b.title}</h3>
                  <p className="text-[15px] leading-relaxed text-ardoise">{b.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------------------------------------------------- côté visiteur */}
        <section className="bg-nuit py-16 text-white sm:py-24">
          <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 sm:px-6 lg:max-w-3xl lg:text-center">
            <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-menthe">Côté client</span>
            <h2 className="font-titre text-3xl font-semibold leading-tight sm:text-[42px]">Un scan, et votre client découvre tout.</h2>
            <p className="text-lg leading-relaxed text-white/75">
              Vos services, votre équipe, vos réalisations et vos coordonnées. Votre client vous écrit sur WhatsApp, vous
              appelle ou enregistre votre contact, sans rien installer.
            </p>
            <ul className="mt-2 flex flex-col gap-3 text-base lg:items-center">
              <li className="flex items-center gap-2.5"><Check className="text-menthe" />Pensée pour les téléphones et les connexions lentes</li>
              <li className="flex items-center gap-2.5"><Check className="text-menthe" />Fonctionne sur iPhone et Android</li>
              <li className="flex items-center gap-2.5"><Check className="text-menthe" />Aucun traceur publicitaire sur votre page</li>
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------- du scan au résultat */}
        <section className="py-16 sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 sm:px-6">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-titre text-3xl font-semibold leading-tight sm:text-[42px]">Du scan à la demande de devis.</h2>
              <p className="text-lg leading-relaxed text-ardoise">Vous savez d’où viennent vos clients et ce qu’ils demandent.</p>
            </div>
            <ul className="grid gap-4 md:grid-cols-3">
              {CIRCUIT.map((c) => (
                <li key={c.title} className="flex flex-col gap-3 rounded-[20px] border border-bordure p-6">
                  <h3 className="text-lg font-semibold">{c.title}</h3>
                  <p className="text-[15px] leading-relaxed text-ardoise">{c.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ------------------------------------------------------ en préparation */}
        <section className="border-t border-bordure py-16 sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 sm:px-6">
            <div className="flex max-w-2xl flex-col gap-3">
              <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-vert">En préparation</span>
              <h2 className="font-titre text-3xl font-semibold leading-tight sm:text-[42px]">Ce qui arrive ensuite.</h2>
              <p className="text-lg leading-relaxed text-ardoise">
                Ces fonctions ne sont pas encore disponibles. Elles arrivent dans les prochaines versions.
              </p>
            </div>
            <ul className="grid gap-4 md:grid-cols-3">
              {COMING.map((c) => (
                <li key={c.title} className="flex flex-col gap-3 rounded-[20px] border border-dashed border-[#B8C6BF] p-6">
                  <span className="self-start rounded-full bg-archive-fond px-2.5 py-1 text-xs font-semibold text-archive">Bientôt disponible</span>
                  <h3 className="text-lg font-semibold">{c.title}</h3>
                  <p className="text-[15px] leading-relaxed text-ardoise">{c.text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* -------------------------------------------------------------- offres */}
        <section id="offres" className="scroll-mt-4 bg-neige py-16 sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 sm:px-6">
            <h2 className="font-titre text-3xl font-semibold leading-tight sm:text-[42px]">Une offre pour chaque étape.</h2>
            <ul className="grid gap-4 md:grid-cols-3">
              {PLANS.map((p) => (
                <li
                  key={p.name}
                  className={`flex flex-col gap-3.5 rounded-[22px] p-7 ${p.featured ? 'bg-nuit text-white' : 'border border-bordure bg-white'}`}
                >
                  <h3 className="font-titre text-[22px] font-semibold">{p.name}</h3>
                  <p className={`grow text-[15px] leading-relaxed ${p.featured ? 'text-white/75' : 'text-ardoise'}`}>{p.text}</p>
                  <p className="font-titre text-3xl font-semibold">
                    {p.price} <span className={`text-sm font-medium ${p.featured ? 'text-white/70' : 'text-ardoise'}`}>FCFA / mois</span>
                  </p>
                  <Link
                    href="/inscription"
                    className={`mt-1 flex h-12 items-center justify-center rounded-xl font-semibold ${
                      p.featured ? 'bg-menthe text-nuit' : 'border-[1.5px] border-encre text-encre'
                    }`}
                  >
                    Commencer avec {p.name}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-sm text-ardoise">
              −20 % en paiement annuel. Paiement directement auprès de Bethel Digital, par Orange Money, Moov Money, virement ou espèces. Supports imprimés en sus.
            </p>
          </div>
        </section>

        {/* ----------------------------------------------------------- questions */}
        <section id="questions" className="scroll-mt-4 py-16 sm:py-20">
          <div className="mx-auto flex max-w-6xl flex-wrap gap-10 px-4 sm:px-6">
            <h2 className="flex-[1_1_280px] font-titre text-3xl font-semibold leading-tight sm:text-[42px]">Questions fréquentes</h2>
            <div className="flex min-w-0 flex-[2_1_520px] flex-col">
              {FAQ.map(([q, a], i) => (
                <details key={q} open={i === 0} className="group border-b border-bordure">
                  <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-3 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                    {q}
                    <span aria-hidden="true" className="text-2xl font-normal text-vert group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="pb-5 text-base leading-relaxed text-ardoise">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ------------------------------------------------------------- appel */}
        <section className="px-4 pb-16 sm:px-6 sm:pb-20">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 rounded-[28px] bg-vert px-6 py-12 text-white sm:px-10">
            <h2 className="max-w-xl font-titre text-3xl font-semibold leading-tight sm:text-4xl">Mettez votre entreprise en ligne cette semaine.</h2>
            <Link href="/inscription" className="flex h-13 items-center rounded-2xl bg-white px-6 text-base font-semibold text-encre">
              Créer ma page
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-nuit py-12 text-sm text-white/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6">
          <div className="flex flex-wrap justify-between gap-8">
            <div className="flex max-w-sm flex-col gap-2">
              <span className="font-titre text-lg font-semibold text-white">Bethel Card</span>
              <span className="leading-relaxed">La page professionnelle des entreprises du Burkina Faso. Un produit Bethel Digital, Ouagadougou.</span>
            </div>
            <nav aria-label="Liens" className="flex flex-col gap-1">
              <Link href="/connexion" className="flex min-h-11 items-center hover:text-white">Connexion</Link>
              <Link href="/inscription" className="flex min-h-11 items-center hover:text-white">Créer ma page</Link>
            </nav>
            <nav aria-label="Informations légales" className="flex flex-col gap-1">
              <Link href="/mentions-legales" className="flex min-h-11 items-center hover:text-white">Mentions légales</Link>
              <Link href="/confidentialite" className="flex min-h-11 items-center hover:text-white">Confidentialité</Link>
              <Link href="/cgu" className="flex min-h-11 items-center hover:text-white">Conditions d’utilisation</Link>
            </nav>
          </div>
          <p className="border-t border-white/10 pt-5 text-[13px]">© {COPYRIGHT_YEAR} Bethel Digital. Tous droits réservés.</p>
        </div>
      </footer>
    </div>
  )
}

const COPYRIGHT_YEAR = 2026

/** Illustration d'une page sur téléphone (décorative, entreprise fictive). */
function PhoneIllustration() {
  return (
    <div aria-hidden="true" className="w-[290px] rounded-[40px] border-[10px] border-nuit bg-neige p-3.5 shadow-[0_30px_60px_rgba(10,31,23,0.25)]">
      <div className="h-20 rounded-2xl bg-nuit bg-[radial-gradient(120%_110%_at_100%_0%,rgba(94,227,161,0.25),transparent_60%)]" />
      <div className="-mt-9 ml-3 flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-neige bg-vert font-titre font-semibold text-white">
        SF
      </div>
      <div className="mt-2 px-1">
        <p className="font-titre text-lg font-semibold leading-tight">Sahel Forage</p>
        <p className="text-xs text-ardoise">Forages et énergie solaire · Ouagadougou</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <span className="flex h-10 items-center justify-center rounded-xl bg-whatsapp text-[13px] font-semibold text-whatsapp-texte">WhatsApp</span>
        <span className="flex h-10 items-center justify-center rounded-xl bg-vert text-[13px] font-semibold text-white">Devis</span>
      </div>
      <div className="mt-3 flex flex-col gap-2 rounded-2xl bg-white p-3 text-[13px]">
        <span className="font-semibold">Nos services</span>
        {['Forage de puits', 'Installation solaire', 'Pompage solaire'].map((s) => (
          <span key={s} className="flex justify-between">
            {s}
            <span className="font-semibold text-vert">Devis</span>
          </span>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <span className="h-14 rounded-lg bg-brume" />
        <span className="h-14 rounded-lg bg-[#E9E3D2]" />
        <span className="h-14 rounded-lg bg-[#D5E0EA]" />
      </div>
    </div>
  )
}
