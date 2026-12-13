import Link from 'next/link'
import { Suspense } from 'react'
import { requireStaff } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { formatSupportCode } from '@/lib/supports/code'
import { supportTypeLabel } from '@/lib/supports/labels'
import { isProvisionalDomain, supportUrl } from '@/lib/supports/qr'
import { BatchForm } from '../forms'

type Search = Promise<{ lot?: string }>

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Africa/Ouagadougou' })

async function Content({ searchParams }: { searchParams: Search }) {
  await requireStaff()
  const { lot } = await searchParams
  const supabase = await createClient()
  const { data: batches } = await supabase
    .from('support_batches')
    .select('id, label, support_type, quantity, has_nfc, is_test, created_at')
    .order('created_at', { ascending: false })
    .limit(20)
  const selected = (batches ?? []).find((b) => b.id === lot) ?? null
  const { data: codes } = selected
    ? await supabase.from('supports').select('id, code, status').eq('batch_id', selected.id).order('code')
    : { data: null }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Supports</h1>
        <p className="mt-1 text-[15px] text-ardoise">
          Créez des codes, puis imprimez leur QR code ou programmez leur puce NFC. Le client les active en les scannant.
        </p>
      </div>

      {selected ? (
        <section aria-labelledby="lot-titre" className="flex flex-col gap-3 rounded-2xl border border-bordure bg-white p-5">
          <h2 id="lot-titre" className="text-base font-semibold">
            Lot « {selected.label as string} »{selected.is_test ? ' · essai' : ''}
          </h2>
          {selected.has_nfc ? (
            <p className="text-sm text-ardoise">Puces NFC : programmez l’adresse « NFC » de chaque code (elle finit par ?n=1).</p>
          ) : null}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-ardoise">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Code</th>
                  <th className="py-2 pr-3 font-semibold">État</th>
                  <th className="py-2 pr-3 font-semibold">Adresse NFC</th>
                  <th className="py-2 font-semibold">QR</th>
                </tr>
              </thead>
              <tbody>
                {(codes ?? []).map((c) => (
                  <tr key={c.id as string} className="border-t border-bordure">
                    <td className="py-2 pr-3 font-mono font-semibold">{formatSupportCode(c.code as string)}</td>
                    <td className="py-2 pr-3">{c.status === 'unassigned' ? 'À activer' : c.status === 'active' ? 'Actif' : 'Désactivé'}</td>
                    <td className="break-all py-2 pr-3 text-ardoise">{supportUrl(c.code as string, true)}</td>
                    <td className="whitespace-nowrap py-2">
                      <a href={`/espace/supports/${c.id as string}/qr.svg?telecharger=1`} className="inline-flex min-h-11 items-center pr-3 font-semibold text-vert-profond">
                        SVG
                      </a>
                      <a href={`/espace/supports/${c.id as string}/qr.png?telecharger=1`} className="inline-flex min-h-11 items-center font-semibold text-vert-profond">
                        PNG
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="nouveau-titre" className="flex flex-col gap-3 rounded-2xl border border-bordure bg-white p-5">
        <h2 id="nouveau-titre" className="text-base font-semibold">
          Nouveau lot
        </h2>
        <BatchForm provisional={isProvisionalDomain()} />
      </section>

      <section aria-labelledby="lots-titre" className="flex flex-col gap-2">
        <h2 id="lots-titre" className="text-base font-semibold">
          Derniers lots
        </h2>
        {(batches ?? []).length === 0 ? (
          <p className="text-sm text-ardoise">Aucun lot pour l’instant.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {(batches ?? []).map((b) => (
              <li key={b.id as string}>
                <Link
                  href={`/admin/supports?lot=${b.id as string}`}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-bordure bg-white px-4 py-2 text-sm hover:border-vert"
                >
                  <span className="font-semibold">
                    {b.label as string}
                    {b.is_test ? <span className="ml-2 font-normal text-ardoise">essai</span> : null}
                  </span>
                  <span className="shrink-0 text-ardoise">
                    {b.quantity as number} · {supportTypeLabel(b.support_type as string)} · {dateFormat.format(new Date(b.created_at as string))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Content searchParams={searchParams} />
    </Suspense>
  )
}
