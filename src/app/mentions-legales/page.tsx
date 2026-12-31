import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/legal'
import { COMPANY } from '@/lib/legal/company'

export const metadata: Metadata = { title: 'Mentions légales' }

const ROWS: [string, string | null][] = [
  ['Éditeur', COMPANY.name],
  ['Forme juridique', COMPANY.legalForm],
  ['RCCM', COMPANY.rccm],
  ['IFU', COMPANY.ifu],
  ['Adresse', COMPANY.address ?? COMPANY.city],
  ['Téléphone', COMPANY.phone],
  ['E-mail', COMPANY.email],
  ['Responsable de la publication', COMPANY.publisher],
]

export default function Page() {
  return (
    <LegalPage title="Mentions légales" intro="Bethel Card est un produit de Bethel Digital, agence digitale au Burkina Faso.">
      <LegalSection title="Éditeur du site">
        <dl className="flex flex-col divide-y divide-bordure rounded-2xl border border-bordure">
          {ROWS.map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-x-4 px-4 py-3">
              <dt className="text-ardoise">{label}</dt>
              <dd className="font-semibold">{value ?? 'À compléter'}</dd>
            </div>
          ))}
        </dl>
      </LegalSection>
      <LegalSection title="Hébergement">
        <ul>
          <li>Site : Vercel Inc., États-Unis (vercel.com). Les pages sont calculées en Irlande.</li>
          <li>Base de données et fichiers : Supabase Inc. (supabase.com), serveurs situés en Irlande.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Contenu des pages d’entreprise">
        <p>
          Chaque entreprise est responsable des textes, des photos et des prix qu’elle publie. Un lien « Signaler cette page » figure en bas de chaque page d’entreprise : Bethel Digital examine
          les signalements et peut masquer ou suspendre un contenu.
        </p>
      </LegalSection>
      <LegalSection title="Propriété">
        <p>La marque Bethel Card, le site et ses modèles appartiennent à Bethel Digital. Les logos, textes et photos d’une entreprise restent sa propriété.</p>
      </LegalSection>
    </LegalPage>
  )
}
