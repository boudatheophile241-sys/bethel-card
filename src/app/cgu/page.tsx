import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/legal'

export const metadata: Metadata = { title: 'Conditions d’utilisation' }

export default function Page() {
  return (
    <LegalPage title="Conditions d’utilisation" intro="Les règles entre Bethel Digital et les entreprises qui utilisent Bethel Card.">
      <LegalSection title="Le service">
        <p>Bethel Card met en ligne la page de votre entreprise, accessible par un lien, un QR code ou une puce NFC, et vous transmet les demandes de vos clients.</p>
      </LegalSection>
      <LegalSection title="Votre compte">
        <ul>
          <li>Vous donnez des informations exactes et vous gardez votre mot de passe secret.</li>
          <li>Vous devez avoir le droit de représenter l’entreprise dont vous créez la page.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Votre contenu">
        <ul>
          <li>Vos textes, photos et logos restent à vous. Vous nous autorisez à les afficher sur votre page.</li>
          <li>Vous devez avoir l’accord des personnes présentées dans votre équipe et sur vos photos.</li>
          <li>Sont interdits : les arnaques, les contenus illégaux ou choquants, et le fait de se faire passer pour une autre entreprise.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Les demandes de vos clients">
        <p>Vous utilisez les coordonnées reçues uniquement pour répondre à la demande. Vous répondez aux clients qui veulent faire corriger ou effacer leurs données.</p>
      </LegalSection>
      <LegalSection title="Offres et paiement">
        <ul>
          <li>Les prix sont en francs CFA et figurent sur la page d’accueil. Les supports imprimés sont facturés à part.</li>
          <li>Le site n’encaisse aucun paiement. Vous payez directement Bethel Digital, qui active ensuite votre offre.</li>
          <li>
            À l’échéance, sans renouvellement, votre page passe en version minimale après un délai de grâce : nom, téléphone, WhatsApp et enregistrement du contact. Le reste est masqué, pas supprimé,
            et revient au renouvellement.
          </li>
        </ul>
      </LegalSection>
      <LegalSection title="Modération">
        <p>
          Si un contenu ne respecte pas ces règles, Bethel Digital peut avertir l’entreprise, masquer le contenu, suspendre la page ou la supprimer. Le motif est indiqué dans l’espace client, et une
          décision peut être annulée.
        </p>
      </LegalSection>
      <LegalSection title="Badge « entreprise vérifiée »">
        <p>Le badge indique que Bethel Digital a examiné le document RCCM fourni. Il ne garantit ni la qualité des travaux ni la solidité de l’entreprise.</p>
      </LegalSection>
      <LegalSection title="Disponibilité et responsabilité">
        <p>
          Nous faisons de notre mieux pour garder le service accessible, sans pouvoir garantir l’absence de coupure. Les devis, les contrats et les travaux se concluent entre l’entreprise et son client :
          Bethel Digital n’y prend pas part.
        </p>
      </LegalSection>
      <LegalSection title="Fin du service">
        <p>Vous pouvez demander la suppression de votre compte à tout moment, dans la page « Paramètres ». Elle prend effet après 14 jours et ne peut plus être annulée ensuite.</p>
      </LegalSection>
      <LegalSection title="Droit applicable">
        <p>Ces conditions sont soumises au droit du Burkina Faso.</p>
      </LegalSection>
    </LegalPage>
  )
}
