import { TextLink } from '@/components/ui'
import { goToActivation } from '../actions'
import { CodeForm } from '../form'

// Saisie manuelle d'un code, quand on ne peut pas scanner le support.
export default function Page() {
  return (
    <div className="flex flex-col gap-5">
      <TextLink href="/espace/supports" className="text-sm">
        Retour aux supports
      </TextLink>
      <div>
        <h1 className="font-titre text-2xl font-semibold">Activer un support</h1>
        <p className="mt-1 text-[15px] text-ardoise">
          Le plus simple : scannez le QR code du support avec l’appareil photo de votre téléphone. Sinon, saisissez son
          code ici.
        </p>
      </div>
      <CodeForm action={goToActivation} />
    </div>
  )
}
