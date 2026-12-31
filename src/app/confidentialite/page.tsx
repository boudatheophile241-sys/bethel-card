import type { Metadata } from 'next'
import { LegalPage, LegalSection } from '@/components/legal'

export const metadata: Metadata = { title: 'Confidentialité' }

// Ce texte décrit ce que l'application fait réellement : toute évolution du
// traitement des données (nouveau service, nouvelle durée) doit le modifier.

export default function Page() {
  return (
    <LegalPage title="Politique de confidentialité" intro="Quelles données Bethel Card utilise, pourquoi, et combien de temps elles sont gardées.">
      <LegalSection title="Vous visitez la page d’une entreprise">
        <ul>
          <li>Aucun cookie publicitaire, aucun traceur extérieur, aucun suivi d’une personne d’une page à l’autre.</li>
          <li>Nous comptons les ouvertures et les clics, sans savoir qui vous êtes : type d’appareil, site d’origine et support scanné. Le détail est gardé 13 mois au plus.</li>
          <li>Si vous touchez WhatsApp, votre message part dans WhatsApp, selon les règles de WhatsApp. Une vidéo ne se charge depuis YouTube que si vous la lancez.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Vous demandez un devis">
        <ul>
          <li>Votre nom, votre numéro WhatsApp et votre message, ainsi que votre e-mail et votre localité si vous les donnez, sont transmis à l’entreprise choisie pour qu’elle vous réponde.</li>
          <li>L’entreprise choisit de les garder 6, 12 ou 24 mois après votre demande. Ils sont ensuite effacés automatiquement.</li>
          <li>L’équipe Bethel Digital ne lit pas ces demandes, sauf si l’entreprise lui ouvre un accès d’assistance de 2 heures. Chaque lecture est alors enregistrée.</li>
          <li>Pour faire corriger ou effacer votre demande, adressez-vous à l’entreprise concernée.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Vous signalez une page">
        <p>Votre message, et votre contact si vous le laissez, sont lus par Bethel Digital seulement. L’entreprise signalée ne les voit pas.</p>
      </LegalSection>
      <LegalSection title="Vous avez un compte">
        <ul>
          <li>Nous gardons votre nom, votre adresse e-mail, votre mot de passe sous forme chiffrée, le contenu de votre page, votre offre et ses échéances.</li>
          <li>Un cookie sert uniquement à vous garder connecté.</li>
          <li>Les actions importantes sont inscrites dans un journal de sécurité.</li>
          <li>Pour le badge « entreprise vérifiée », votre document RCCM est stocké dans un espace privé, lisible par les seules personnes chargées de la vérification.</li>
        </ul>
      </LegalSection>
      <LegalSection title="Protection contre les abus">
        <p>
          Les formulaires publics utilisent Cloudflare Turnstile pour bloquer les robots. Une empreinte de votre adresse Internet, et non l’adresse elle-même, sert à limiter le nombre d’envois ; elle
          est effacée après un jour environ.
        </p>
      </LegalSection>
      <LegalSection title="Où sont les données">
        <p>
          Elles sont stockées en Irlande chez Supabase, et le site est servi par Vercel. Ces prestataires agissent pour notre compte. Nous ne vendons aucune donnée.
        </p>
      </LegalSection>
      <LegalSection title="Vos droits">
        <ul>
          <li>Dans votre espace, page « Paramètres », vous pouvez télécharger vos données et demander la suppression de votre compte.</li>
          <li>
            La suppression prend effet après 14 jours, pendant lesquels vous pouvez l’annuler. Le contenu, l’équipe, les demandes et les statistiques sont effacés. Nous gardons le journal de sécurité,
            l’historique des offres activées et le code des supports imprimés, qui sont désactivés.
          </li>
          <li>Vous pouvez aussi vous adresser à Bethel Digital, ou à la Commission de l’Informatique et des Libertés (CIL) du Burkina Faso.</li>
        </ul>
      </LegalSection>
    </LegalPage>
  )
}
