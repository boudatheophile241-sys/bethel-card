'use client'

import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from 'react'
import { Alert, Checkbox, Field, PrimaryButton, SecondaryButton, SelectField, TextArea } from '@/components/ui'
import { DEFAULT_PAGE_DOCUMENT } from '@/lib/studio/defaults'
import { ACCENT_LABELS, BLOCK_LABELS, BUTTON_ACTION_OPTIONS, GALLERY_RATIO_OPTIONS, NETWORK_OPTIONS, THEME_OPTIONS } from '@/lib/studio/labels'
import { ACCENT_PRESETS, ESSENTIAL_BLOCKS, FIXED_BLOCKS, MULTIPLE_BLOCKS, type AccentPreset, type Block, type BlockType, type PageDocument } from '@/lib/studio/schema'
import type { StudioMedia, StudioState } from '@/lib/studio/server'
import { fileSize } from '@/lib/content/format'
import { TEMPLATES, applyTemplate, type TemplateKey } from '@/lib/studio/templates'
import { parseVideo } from '@/lib/studio/video'
import { publishPage, restoreVersion, saveDraft, uploadDocument, uploadGalleryImage, type StudioResult, type UploadResult } from './actions'

// Studio v1 (étape 4b). Le brouillon s'enregistre tout seul une seconde après
// la dernière modification ; la page en ligne ne change qu'au clic sur
// « Publier ». Mobile d'abord : onglets ; sur ordinateur, l'aperçu est à droite.

type Tab = 'blocs' | 'theme' | 'historique' | 'apercu'
type SaveState = 'idle' | 'pending' | 'saving' | 'error'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Ouagadougou' })
// Bibliothèque : les blocs de la page par défaut, puis les blocs facultatifs.
const ADDABLE: BlockType[] = [
  ...(DEFAULT_PAGE_DOCUMENT.blocks.map((b) => b.type) as BlockType[]).filter((t) => !(FIXED_BLOCKS as readonly string[]).includes(t)),
  'gallery',
  'video',
  'documents',
  'text_button',
  'booking',
]

type MediaMap = Record<string, StudioMedia>
type AddMedia = (id: string, media: StudioMedia) => void

function newBlock(type: BlockType): Block {
  const id = `${type}-${Date.now().toString(36)}`
  const base = { id, hidden: false, title: undefined, intro: undefined }
  switch (type) {
    case 'services':
    case 'products':
      return { ...base, type, settings: { showPrice: true } }
    case 'projects':
      return { ...base, type, settings: { count: 6 } }
    case 'team':
      return { ...base, type, settings: { groupByDepartment: true } }
    case 'social':
      return { ...base, type, settings: { accounts: [] } }
    case 'header':
      return { ...base, type, settings: { showOpenStatus: true } }
    case 'gallery':
      return { ...base, type, settings: { images: [], ratio: '4:3' } }
    case 'documents':
      return { ...base, type, settings: { files: [] } }
    case 'video':
      return { ...base, type, settings: { url: undefined } }
    case 'text_button':
      return { ...base, type, settings: { text: undefined, buttonLabel: undefined, buttonAction: 'whatsapp', buttonUrl: undefined } }
    case 'booking':
      return { ...base, type, settings: { buttonLabel: undefined, url: undefined } }
    default:
      return { ...base, type, settings: {} } as Block
  }
}

export function Studio({ initial, media: initialMedia, slug }: { initial: StudioState; media: MediaMap; slug: string }) {
  const [doc, setDoc] = useState<PageDocument>(initial.doc)
  const [media, setMedia] = useState<MediaMap>(initialMedia)
  const addMedia: AddMedia = useCallback((id, m) => setMedia((all) => ({ ...all, [id]: m })), [])
  const [revision, setRevision] = useState(initial.revision)
  const [save, setSave] = useState<SaveState>('idle')
  const [error, setError] = useState<{ message: string; conflict?: boolean } | null>(null)
  const [published, setPublished] = useState(initial.published)
  const [dirty, setDirty] = useState(initial.dirty)
  const [justPublished, setJustPublished] = useState(false)
  const [previewKey, setPreviewKey] = useState(0)
  const [tab, setTab] = useState<Tab>('blocs')
  const [open, setOpen] = useState<string | null>(null)
  const [publishing, startPublish] = useTransition()
  const [restoring, startRestore] = useTransition()
  const revisionRef = useRef(revision)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const apply = useCallback((result: StudioResult) => {
    if (result.ok) {
      revisionRef.current = result.revision
      setRevision(result.revision)
      setError(null)
      return true
    }
    setError({ message: result.error, conflict: result.conflict })
    return false
  }, [])

  // Enregistrement automatique, une seconde après la dernière modification.
  const change = useCallback(
    (next: PageDocument) => {
      setDoc(next)
      setDirty(true)
      setJustPublished(false)
      setSave('pending')
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(async () => {
        setSave('saving')
        const ok = apply(await saveDraft(next, revisionRef.current))
        setSave(ok ? 'idle' : 'error')
        if (ok) setPreviewKey((k) => k + 1)
      }, 1000)
    },
    [apply],
  )

  // Avertir avant de quitter la page avec une modification non enregistrée.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save === 'pending' || save === 'saving') e.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [save])

  const updateBlock = (id: string, patch: (b: Block) => Block) => change({ ...doc, blocks: doc.blocks.map((b) => (b.id === id ? patch(b) : b)) })
  const move = (index: number, delta: -1 | 1) => {
    const blocks = [...doc.blocks]
    const [item] = blocks.splice(index, 1)
    blocks.splice(index + delta, 0, item)
    change({ ...doc, blocks })
  }

  const publish = () =>
    startPublish(async () => {
      const result = await publishPage(revisionRef.current)
      if (apply(result) && result.ok) {
        setPublished({ version: result.version ?? 0, at: new Date().toISOString() })
        setDirty(false)
        setJustPublished(true)
      }
    })

  const restore = (versionId: string) =>
    startRestore(async () => {
      const result = await restoreVersion(versionId, revisionRef.current)
      if (apply(result)) window.location.reload()
    })

  const status =
    save === 'pending' || save === 'saving'
      ? 'Enregistrement…'
      : save === 'error'
        ? 'Brouillon non enregistré'
        : justPublished
          ? `Publié à l’instant · version ${published?.version}`
          : dirty
            ? revision === 0
              ? 'Aucune modification'
              : 'Brouillon enregistré · non publié'
            : 'À jour avec la page en ligne'
  const canPublish = save === 'idle' && dirty && revision > 0 && !publishing && !restoring

  const tabs: { id: Tab; label: string; desktop: boolean }[] = [
    { id: 'blocs', label: 'Blocs', desktop: true },
    { id: 'theme', label: 'Thème', desktop: true },
    { id: 'historique', label: 'Historique', desktop: true },
    { id: 'apercu', label: 'Aperçu', desktop: false },
  ]

  return (
    // Sur ordinateur, le Studio sort de la colonne de l'espace pour placer
    // l'aperçu à côté des réglages.
    <div className="flex flex-col gap-4 lg:relative lg:left-1/2 lg:w-[min(1200px,calc(100vw-2rem))] lg:-translate-x-1/2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-titre text-2xl font-semibold">Studio</h1>
          <p className="text-sm text-ardoise" role="status" aria-live="polite">
            {status}
          </p>
        </div>
        <div className="sm:w-56">
          <PrimaryButton type="button" onClick={publish} disabled={!canPublish}>
            {publishing ? 'Publication…' : 'Publier'}
          </PrimaryButton>
        </div>
      </div>
      <p className="text-[13px] text-ardoise">
        La mise en page change en ligne au moment de publier. Les services, réalisations, produits et fiches publiés sont
        visibles dès leur enregistrement, dans leurs propres écrans.
      </p>
      {initial.recovered && <Alert tone="info">Le brouillon précédent était illisible : le Studio repart de la mise en page par défaut.</Alert>}
      {error && (
        <Alert>
          {error.message}
          {error.conflict && (
            <button type="button" onClick={() => window.location.reload()} className="ml-2 min-h-11 font-semibold underline">
              Recharger
            </button>
          )}
        </Alert>
      )}

      <div role="tablist" aria-label="Studio" className="flex gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold ${t.desktop ? '' : 'lg:hidden'} ${
              tab === t.id ? 'bg-nuit text-white' : 'bg-white text-encre'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="lg:grid lg:grid-cols-[420px_minmax(0,1fr)] lg:items-start lg:gap-6">
        <div className={tab === 'apercu' ? 'hidden lg:block' : ''}>
          {(tab === 'blocs' || tab === 'apercu') && (
            <BlockList
              doc={doc}
              media={media}
              addMedia={addMedia}
              rights={initial.rights}
              open={open}
              setOpen={setOpen}
              move={move}
              updateBlock={updateBlock}
              remove={(id) => change({ ...doc, blocks: doc.blocks.filter((b) => b.id !== id) })}
              replace={(next) => {
                change(next)
                setOpen(null)
              }}
              add={(type) => {
                const block = newBlock(type)
                change({ ...doc, blocks: [...doc.blocks, block] })
                setOpen(block.id)
              }}
            />
          )}
          {tab === 'theme' && <ThemePanel doc={doc} rights={initial.rights} change={change} />}
          {tab === 'historique' && <History versions={initial.versions} published={published} dirty={dirty} canRestore={initial.rights.versionHistory} restore={restore} busy={publishing || restoring || save !== 'idle'} />}
        </div>
        <div className={tab === 'apercu' ? '' : 'hidden lg:block'}>
          <Preview previewKey={previewKey} slug={slug} />
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- blocs
function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-bordure bg-white text-encre hover:bg-neige disabled:opacity-35"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" aria-hidden>
        {children}
      </svg>
    </button>
  )
}

function BlockList({
  doc,
  media,
  addMedia,
  rights,
  open,
  setOpen,
  move,
  updateBlock,
  remove,
  replace,
  add,
}: {
  doc: PageDocument
  media: MediaMap
  addMedia: AddMedia
  rights: StudioState['rights']
  open: string | null
  setOpen: (id: string | null) => void
  move: (index: number, delta: -1 | 1) => void
  updateBlock: (id: string, patch: (b: Block) => Block) => void
  remove: (id: string) => void
  replace: (doc: PageDocument) => void
  add: (type: BlockType) => void
}) {
  const present = new Set(doc.blocks.map((b) => b.type))
  const missing = ADDABLE.filter((t) => !present.has(t) || MULTIPLE_BLOCKS.includes(t))
  const allowed = (t: BlockType) => rights.blocks === 'all' || ESSENTIAL_BLOCKS.includes(t)
  const fixedCount = FIXED_BLOCKS.length

  return (
    <div className="flex flex-col gap-4">
      <Templates apply={(key) => replace(applyTemplate(doc, key, allowed, newBlock))} />
      <ol className="flex flex-col gap-2">
        {doc.blocks.map((block, index) => {
          const fixed = index < fixedCount
          const label = BLOCK_LABELS[block.type]
          const outOfPlan = !allowed(block.type)
          return (
            <li key={block.id} className="rounded-2xl border border-bordure bg-white">
              <div className="flex items-center gap-2 p-2.5">
                <button
                  type="button"
                  onClick={() => setOpen(open === block.id ? null : block.id)}
                  aria-expanded={open === block.id}
                  className="flex min-h-11 min-w-0 grow flex-col items-start justify-center px-1.5 text-left"
                >
                  <span className="font-semibold">{label.name}</span>
                  <span className="text-[13px] text-ardoise">
                    {fixed ? 'Fixe' : outOfPlan ? 'Non affiché : offre Business' : block.hidden ? 'Masqué' : 'Affiché'}
                    {' · '}
                    {open === block.id ? 'Fermer' : 'Modifier'}
                  </span>
                </button>
                {!fixed && (
                  <>
                    <IconButton label={`Monter ${label.name}`} onClick={() => move(index, -1)} disabled={index <= fixedCount}>
                      <path d="M12 19V5M5 12l7-7 7 7" />
                    </IconButton>
                    <IconButton label={`Descendre ${label.name}`} onClick={() => move(index, 1)} disabled={index === doc.blocks.length - 1}>
                      <path d="M12 5v14M5 12l7 7 7-7" />
                    </IconButton>
                    <IconButton label={block.hidden ? `Afficher ${label.name}` : `Masquer ${label.name}`} onClick={() => updateBlock(block.id, (b) => ({ ...b, hidden: !b.hidden }))}>
                      {block.hidden ? (
                        <>
                          <path d="M3 3l18 18" />
                          <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 9 4.5 10 7-.4 1-1.2 2.3-2.4 3.5M6.6 6.6C4.3 8 2.7 10.2 2 12c1 2.5 5 7 10 7 1.7 0 3.2-.5 4.6-1.2" />
                        </>
                      ) : (
                        <>
                          <path d="M2 12c1-2.5 5-7 10-7s9 4.5 10 7c-1 2.5-5 7-10 7S3 14.5 2 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </>
                      )}
                    </IconButton>
                  </>
                )}
              </div>
              {open === block.id && (
                <div className="flex flex-col gap-3 border-t border-bordure p-4">
                  <p className="text-[13px] text-ardoise">{label.hint}</p>
                  <BlockSettings block={block} media={media} addMedia={addMedia} update={(patch) => updateBlock(block.id, patch)} />
                  {!fixed && (
                    <button type="button" onClick={() => remove(block.id)} className="min-h-11 self-start text-sm font-semibold text-erreur">
                      Retirer ce bloc de la page
                    </button>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ol>

      {missing.length > 0 && (
        <section aria-labelledby="ajouter-titre" className="flex flex-col gap-2">
          <h2 id="ajouter-titre" className="text-sm font-semibold">
            Ajouter un bloc
          </h2>
          <ul className="flex flex-wrap gap-2">
            {missing.map((type) => (
              <li key={type}>
                <button
                  type="button"
                  onClick={() => add(type)}
                  disabled={!allowed(type)}
                  className="flex min-h-11 items-center rounded-xl border border-bordure bg-white px-4 text-sm font-semibold hover:border-vert disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {BLOCK_LABELS[type].name}
                  {!allowed(type) && <span className="ml-2 font-normal text-ardoise">offre Business</span>}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[13px] text-ardoise">Retirer un bloc ne supprime aucune donnée : vos services, réalisations et fiches restent enregistrés.</p>
        </section>
      )}
    </div>
  )
}

function Templates({ apply }: { apply: (key: TemplateKey) => void }) {
  const [chosen, setChosen] = useState<TemplateKey | null>(null)
  return (
    <details className="rounded-2xl border border-bordure bg-white">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold">Partir d’un modèle</summary>
      <div className="flex flex-col gap-2 border-t border-bordure p-3">
        {(Object.keys(TEMPLATES) as TemplateKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setChosen(key)}
            aria-pressed={chosen === key}
            className="flex min-h-11 flex-col items-start rounded-xl border border-bordure px-3 py-2 text-left aria-pressed:border-vert aria-pressed:bg-brume"
          >
            <span className="text-sm font-semibold">{TEMPLATES[key].name}</span>
            <span className="text-[13px] text-ardoise">{TEMPLATES[key].hint}</span>
          </button>
        ))}
        {chosen && (
          <div className="flex flex-col gap-2 rounded-xl bg-neige p-3">
            <p className="text-[13px] text-encre">
              L’ordre des blocs sera remplacé par celui du modèle «&nbsp;{TEMPLATES[chosen].name}&nbsp;». Les blocs absents du modèle sont retirés de la page ; vos
              services, réalisations et photos restent enregistrés. Rien ne change en ligne avant «&nbsp;Publier&nbsp;».
            </p>
            <div className="flex flex-wrap gap-2">
              <SecondaryButton
                type="button"
                onClick={() => {
                  apply(chosen)
                  setChosen(null)
                }}
              >
                Appliquer ce modèle
              </SecondaryButton>
              <button type="button" onClick={() => setChosen(null)} className="min-h-11 px-3 text-sm font-semibold text-ardoise">
                Annuler
              </button>
            </div>
          </div>
        )}
      </div>
    </details>
  )
}

function BlockSettings({ block, media, addMedia, update }: { block: Block; media: MediaMap; addMedia: AddMedia; update: (patch: (b: Block) => Block) => void }) {
  const label = BLOCK_LABELS[block.type]
  const set = <K extends string>(key: K, value: unknown) => update((b) => ({ ...b, settings: { ...b.settings, [key]: value } }) as Block)
  const titled = block.type !== 'header' && block.type !== 'actions'

  return (
    <>
      {titled && (
        <>
          <Field
            label={block.type === 'text_button' ? 'Titre du bloc (facultatif)' : 'Titre du bloc'}
            name={`${block.id}-titre`}
            value={block.title ?? ''}
            placeholder={label.title}
            maxLength={60}
            onChange={(e) => update((b) => ({ ...b, title: e.target.value || undefined }))}
          />
          <Field
            label="Texte d’introduction (facultatif)"
            name={`${block.id}-intro`}
            value={block.intro ?? ''}
            maxLength={240}
            onChange={(e) => update((b) => ({ ...b, intro: e.target.value || undefined }))}
          />
        </>
      )}
      {block.type === 'header' && (
        <Checkbox label="Afficher « Ouvert maintenant »" hint="Calculé à partir de vos horaires." checked={block.settings.showOpenStatus} onChange={(e) => set('showOpenStatus', e.target.checked)} />
      )}
      {(block.type === 'services' || block.type === 'products') && (
        <Checkbox label="Afficher les prix" checked={block.settings.showPrice} onChange={(e) => set('showPrice', e.target.checked)} />
      )}
      {block.type === 'projects' && (
        <SelectField label="Nombre affiché avant « Tout voir »" name={`${block.id}-nombre`} value={String(block.settings.count)} onChange={(e) => set('count', Number(e.target.value))}>
          <option value="3">3</option>
          <option value="6">6</option>
          <option value="9">9</option>
        </SelectField>
      )}
      {block.type === 'team' && (
        <Checkbox label="Regrouper par département" checked={block.settings.groupByDepartment} onChange={(e) => set('groupByDepartment', e.target.checked)} />
      )}
      {block.type === 'social' && <SocialAccounts block={block} set={set} />}
      {block.type === 'gallery' && <GallerySettings block={block} media={media} addMedia={addMedia} set={set} />}
      {block.type === 'documents' && <DocumentsSettings block={block} media={media} addMedia={addMedia} set={set} />}
      {block.type === 'video' && <VideoSettings block={block} set={set} />}
      {block.type === 'text_button' && <TextButtonSettings block={block} set={set} />}
      {block.type === 'booking' && (
        <>
          <Field
            label="Lien de réservation"
            name={`${block.id}-lien`}
            type="url"
            inputMode="url"
            placeholder="https://calendly.com/…"
            hint="Votre outil de réservation (Calendly, Google Agenda, Zcal…). Il s’ouvre dans un nouvel onglet."
            value={block.settings.url ?? ''}
            maxLength={500}
            onChange={(e) => set('url', e.target.value.trim() || undefined)}
          />
          <Field
            label="Texte du bouton"
            name={`${block.id}-bouton`}
            placeholder="Réserver un créneau"
            value={block.settings.buttonLabel ?? ''}
            maxLength={40}
            onChange={(e) => set('buttonLabel', e.target.value || undefined)}
          />
        </>
      )}
    </>
  )
}

type SetSetting = (key: string, value: unknown) => void

/** Envoi d'un fichier : une action serveur par fichier, erreurs affichées sur place. */
function useUpload(action: (data: FormData) => Promise<UploadResult>, addMedia: AddMedia, onDone: (ids: string[]) => void) {
  const [pending, start] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const send = (files: FileList | null, max: number) => {
    const list = Array.from(files ?? []).slice(0, max)
    if (list.length === 0) return
    setError(null)
    start(async () => {
      // Les fichiers envoyés sont ajoutés au bloc en une fois, à la fin (même
      // si l'un d'eux est refusé en route).
      const ids: string[] = []
      for (const file of list) {
        const data = new FormData()
        data.set('fichier', file)
        const result = await action(data)
        if (!result.ok) {
          setError(result.error)
          break
        }
        addMedia(result.id, result.media)
        ids.push(result.id)
      }
      if (ids.length > 0) onDone(ids)
    })
  }
  return { pending, error, send }
}

function FileButton({ label, accept, multiple, pending, onFiles }: { label: string; accept: string; multiple?: boolean; pending: boolean; onFiles: (files: FileList | null) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-[1.5px] border-encre px-4 text-sm font-semibold has-[:disabled]:cursor-wait has-[:disabled]:opacity-60">
      {pending ? 'Envoi en cours…' : label}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={pending}
        className="sr-only"
        onChange={(e) => {
          onFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </label>
  )
}

function GallerySettings({ block, media, addMedia, set }: { block: Extract<Block, { type: 'gallery' }>; media: MediaMap; addMedia: AddMedia; set: SetSetting }) {
  const images = block.settings.images
  const upload = useUpload(uploadGalleryImage, addMedia, (ids) => set('images', [...images, ...ids.map((mediaId) => ({ mediaId, caption: undefined }))]))
  const replace = (index: number, patch: Partial<(typeof images)[number]>) => set('images', images.map((img, i) => (i === index ? { ...img, ...patch } : img)))
  const move = (index: number, delta: -1 | 1) => {
    const next = [...images]
    const [moved] = next.splice(index, 1)
    next.splice(index + delta, 0, moved!)
    set('images', next)
  }

  return (
    <div className="flex flex-col gap-3">
      <SelectField label="Format des images" name={`${block.id}-format`} value={block.settings.ratio} onChange={(e) => set('ratio', e.target.value)}>
        {GALLERY_RATIO_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
      {images.length > 0 && (
        <ul className="flex flex-col gap-2">
          {images.map((img, index) => {
            const m = media[img.mediaId]
            return (
              <li key={`${img.mediaId}-${index}`} className="flex flex-col gap-2 rounded-xl bg-neige p-3">
                <div className="flex items-center gap-3">
                  {m ? (
                    // Vignette dans l'espace client : l'image est déjà réduite à l'envoi.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-bordure text-xs text-ardoise">Indisponible</span>
                  )}
                  <span className="grow text-sm text-ardoise">Image {index + 1}</span>
                  <IconButton label={`Monter l’image ${index + 1}`} onClick={() => move(index, -1)} disabled={index === 0}>
                    <path d="M12 19V5M5 12l7-7 7 7" />
                  </IconButton>
                  <IconButton label={`Descendre l’image ${index + 1}`} onClick={() => move(index, 1)} disabled={index === images.length - 1}>
                    <path d="M12 5v14M5 12l7 7 7-7" />
                  </IconButton>
                </div>
                <Field
                  label="Légende (facultatif)"
                  name={`${block.id}-legende-${index}`}
                  value={img.caption ?? ''}
                  maxLength={120}
                  onChange={(e) => replace(index, { caption: e.target.value || undefined })}
                />
                <button type="button" onClick={() => set('images', images.filter((_, i) => i !== index))} className="min-h-11 self-start text-sm font-semibold text-erreur">
                  Retirer cette image
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {upload.error && <Alert>{upload.error}</Alert>}
      {images.length < 24 && (
        <FileButton label="Ajouter des photos" accept="image/jpeg,image/png,image/webp" multiple pending={upload.pending} onFiles={(files) => upload.send(files, 24 - images.length)} />
      )}
      <p className="text-[13px] text-ardoise">Photos JPEG, PNG ou WebP, 10 Mo au plus. Elles sont réduites automatiquement pour charger vite.</p>
    </div>
  )
}

function DocumentsSettings({ block, media, addMedia, set }: { block: Extract<Block, { type: 'documents' }>; media: MediaMap; addMedia: AddMedia; set: SetSetting }) {
  const files = block.settings.files
  const upload = useUpload(uploadDocument, addMedia, (ids) => set('files', [...files, ...ids.map((mediaId) => ({ mediaId, label: undefined }))]))
  const replace = (index: number, patch: Partial<(typeof files)[number]>) => set('files', files.map((f, i) => (i === index ? { ...f, ...patch } : f)))

  return (
    <div className="flex flex-col gap-3">
      {files.map((file, index) => {
        const m = media[file.mediaId]
        return (
          <div key={`${file.mediaId}-${index}`} className="flex flex-col gap-2 rounded-xl bg-neige p-3">
            <p className="text-sm text-ardoise">
              Document {index + 1}
              {m ? ` · PDF, ${fileSize(m.size)}` : ' · indisponible'}
            </p>
            <Field
              label="Libellé du lien"
              name={`${block.id}-libelle-${index}`}
              placeholder="Télécharger notre brochure"
              value={file.label ?? ''}
              maxLength={80}
              onChange={(e) => replace(index, { label: e.target.value || undefined })}
            />
            <button type="button" onClick={() => set('files', files.filter((_, i) => i !== index))} className="min-h-11 self-start text-sm font-semibold text-erreur">
              Retirer ce document
            </button>
          </div>
        )
      })}
      {upload.error && <Alert>{upload.error}</Alert>}
      {files.length < 5 && <FileButton label="Ajouter un PDF" accept="application/pdf" pending={upload.pending} onFiles={(list) => upload.send(list, 5 - files.length)} />}
    </div>
  )
}

function VideoSettings({ block, set }: { block: Extract<Block, { type: 'video' }>; set: SetSetting }) {
  const [value, setValue] = useState(block.settings.url ?? '')
  const video = parseVideo(value || undefined)
  const invalid = value !== '' && !video
  return (
    <>
      <Field
        label="Lien de la vidéo"
        name={`${block.id}-lien`}
        type="url"
        inputMode="url"
        placeholder="https://www.youtube.com/watch?v=…"
        value={value}
        maxLength={500}
        error={invalid ? 'Collez l’adresse d’une vidéo YouTube ou Facebook (https).' : undefined}
        hint={video?.provider === 'facebook' ? 'Vidéo Facebook : un bouton l’ouvrira chez Facebook (pas de lecteur intégré, pour ne pas suivre vos visiteurs).' : undefined}
        onChange={(e) => {
          const next = e.target.value.trim()
          setValue(next)
          // Seul un lien reconnu est enregistré ; un lien en cours de saisie ne bloque pas l'enregistrement.
          if (next === '' || parseVideo(next)) set('url', next || undefined)
        }}
      />
    </>
  )
}

function TextButtonSettings({ block, set }: { block: Extract<Block, { type: 'text_button' }>; set: SetSetting }) {
  const { text, buttonLabel, buttonAction, buttonUrl } = block.settings
  return (
    <>
      <TextArea
        label="Texte"
        name={`${block.id}-texte`}
        rows={5}
        maxLength={600}
        value={text ?? ''}
        hint="Texte simple, 600 caractères au plus. Les retours à la ligne sont conservés."
        onChange={(e) => set('text', e.target.value || undefined)}
      />
      <SelectField label="Action du bouton" name={`${block.id}-action`} value={buttonAction} onChange={(e) => set('buttonAction', e.target.value)}>
        {BUTTON_ACTION_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </SelectField>
      {buttonAction === 'link' && (
        <Field
          label="Adresse du lien"
          name={`${block.id}-lien`}
          type="url"
          inputMode="url"
          placeholder="https://…"
          value={buttonUrl ?? ''}
          maxLength={500}
          onChange={(e) => set('buttonUrl', e.target.value.trim() || undefined)}
        />
      )}
      <Field
        label="Texte du bouton (facultatif)"
        name={`${block.id}-bouton`}
        value={buttonLabel ?? ''}
        maxLength={40}
        onChange={(e) => set('buttonLabel', e.target.value || undefined)}
      />
    </>
  )
}

function SocialAccounts({ block, set }: { block: Extract<Block, { type: 'social' }>; set: (key: 'accounts', value: unknown) => void }) {
  const accounts = block.settings.accounts
  const replace = (index: number, patch: Partial<(typeof accounts)[number]>) => set('accounts', accounts.map((a, i) => (i === index ? { ...a, ...patch } : a)))
  return (
    <div className="flex flex-col gap-3">
      {accounts.map((account, index) => (
        <div key={index} className="flex flex-col gap-2 rounded-xl bg-neige p-3">
          <SelectField label="Réseau" name={`${block.id}-reseau-${index}`} value={account.network} onChange={(e) => replace(index, { network: e.target.value as typeof account.network })}>
            {NETWORK_OPTIONS.map((n) => (
              <option key={n.value} value={n.value}>
                {n.label}
              </option>
            ))}
          </SelectField>
          <Field
            label="Adresse de la page"
            name={`${block.id}-lien-${index}`}
            type="url"
            inputMode="url"
            placeholder="https://www.facebook.com/…"
            value={account.url}
            maxLength={500}
            onChange={(e) => replace(index, { url: e.target.value.trim() })}
          />
          <button type="button" onClick={() => set('accounts', accounts.filter((_, i) => i !== index))} className="min-h-11 self-start text-sm font-semibold text-erreur">
            Retirer ce compte
          </button>
        </div>
      ))}
      {accounts.length < 8 && (
        <SecondaryButton type="button" onClick={() => set('accounts', [...accounts, { network: 'facebook', url: 'https://' }])}>
          Ajouter un compte
        </SecondaryButton>
      )}
    </div>
  )
}

// ---------------------------------------------------------------- thème
function ThemePanel({ doc, rights, change }: { doc: PageDocument; rights: StudioState['rights']; change: (d: PageDocument) => void }) {
  const advanced = rights.themeLevel === 'advanced' || rights.themeLevel === 'brand'
  const custom = !(doc.theme.accent in ACCENT_PRESETS)
  const [hex, setHex] = useState(custom ? doc.theme.accent : '')
  const setTheme = (patch: Partial<PageDocument['theme']>) => change({ ...doc, theme: { ...doc.theme, ...patch } })

  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-bordure bg-white p-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">Couleur principale</legend>
        <p className="text-[13px] text-ardoise">Boutons, liens et accents de la page. Le bouton WhatsApp garde sa couleur.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(Object.keys(ACCENT_PRESETS) as AccentPreset[]).map((key) => (
            <label key={key} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-bordure px-3 has-[:checked]:border-vert has-[:checked]:bg-brume">
              <input type="radio" name="accent" value={key} checked={doc.theme.accent === key} onChange={() => setTheme({ accent: key })} className="sr-only" />
              <span className="h-6 w-6 shrink-0 rounded-full" style={{ background: ACCENT_PRESETS[key] }} aria-hidden />
              <span className="text-sm font-semibold">{ACCENT_LABELS[key]}</span>
            </label>
          ))}
        </div>
        {advanced ? (
          <div className="flex items-end gap-2">
            <div className="grow">
              <Field label="Ou votre couleur (code)" name="accent-libre" placeholder="#1D5B9A" value={hex} maxLength={7} onChange={(e) => setHex(e.target.value.trim())} />
            </div>
            <SecondaryButton type="button" onClick={() => /^#[0-9a-f]{6}$/i.test(hex) && setTheme({ accent: hex.toUpperCase() })} disabled={!/^#[0-9a-f]{6}$/i.test(hex)}>
              Appliquer
            </SecondaryButton>
          </div>
        ) : (
          <p className="text-[13px] text-ardoise">Couleur libre : à partir de l’offre Business.</p>
        )}
        <p className="text-[13px] text-ardoise">Contraste vérifié : une couleur trop claire pour du texte blanc est refusée.</p>
      </fieldset>

      <Checkbox
        label="Afficher « Page créée avec Bethel Card » en bas de la page"
        hint={rights.removeBranding ? undefined : 'Retrait possible à partir de l’offre Business.'}
        checked={doc.theme.branding}
        disabled={!rights.removeBranding}
        onChange={(e) => setTheme({ branding: e.target.checked })}
      />
      {(Object.keys(THEME_OPTIONS) as ThemeOptionKey[]).map((key) => (
        <fieldset key={key} className="flex flex-col gap-2" disabled={!advanced}>
          <legend className="mb-1 text-sm font-semibold">{THEME_OPTIONS[key].label}</legend>
          <div className="grid grid-cols-3 gap-2">
            {THEME_OPTIONS[key].options.map((o) => (
              <label
                key={o.value}
                className="flex min-h-11 cursor-pointer flex-col justify-center rounded-xl border border-bordure px-3 py-2 has-[:checked]:border-vert has-[:checked]:bg-brume has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
              >
                <input type="radio" name={key} value={o.value} checked={doc.theme[key] === o.value} onChange={() => setTheme({ [key]: o.value })} className="sr-only" />
                <span className="text-sm font-semibold">{o.label}</span>
                {o.hint && <span className="text-xs text-ardoise">{o.hint}</span>}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
      {!advanced && <p className="text-[13px] text-ardoise">Fond, police, coins et espacement : à partir de l’offre Business.</p>}
      {doc.theme.surface === 'sombre' && doc.theme.accent === 'nuit' && (
        <p className="text-[13px] text-ardoise">Sur fond sombre, la couleur Nuit ne se verrait pas : la page utilise le vert Bethel.</p>
      )}
    </div>
  )
}

type ThemeOptionKey = keyof typeof THEME_OPTIONS

// ------------------------------------------------------------ historique
function History({
  versions,
  published,
  dirty,
  canRestore,
  restore,
  busy,
}: {
  versions: StudioState['versions']
  published: StudioState['published']
  dirty: boolean
  canRestore: boolean
  restore: (id: string) => void
  busy: boolean
}) {
  if (versions.length === 0) return <p className="text-sm text-ardoise">Aucune version publiée pour l’instant.</p>
  return (
    <div className="flex flex-col gap-2">
      <p className="text-[13px] text-ardoise">
        Reprendre une version la copie dans le brouillon : la page en ligne ne change qu’au moment de publier.
        {!canRestore && ' Reprendre une ancienne version : à partir de l’offre Business.'}
      </p>
      <ul className="flex flex-col gap-2">
        {versions.map((v) => (
          <li key={v.id} className="flex items-center justify-between gap-3 rounded-2xl border border-bordure bg-white px-4 py-2.5">
            <span className="text-sm">
              <span className="font-semibold">Version {v.version}</span>
              {published?.version === v.version && <span className="ml-2 text-vert-profond">en ligne</span>}
              <span className="block text-[13px] text-ardoise">{dateFormat.format(new Date(v.at))}</span>
            </span>
            {published?.version === v.version
              ? dirty && (
                  <button type="button" onClick={() => restore(v.id)} disabled={busy} className="min-h-11 shrink-0 text-right text-sm font-semibold text-vert-profond disabled:opacity-50">
                    Annuler mes modifications
                  </button>
                )
              : canRestore && (
                  <button type="button" onClick={() => restore(v.id)} disabled={busy} className="min-h-11 shrink-0 text-right text-sm font-semibold text-vert-profond disabled:opacity-50">
                    Reprendre dans le brouillon
                  </button>
                )}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ----------------------------------------------------------------- aperçu
function Preview({ previewKey, slug }: { previewKey: number; slug: string }) {
  const [mode, setMode] = useState<'mobile' | 'ordinateur'>('mobile')
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)

  useEffect(() => {
    if (!box.current) return
    const observer = new ResizeObserver(([entry]) => setScale(Math.min(1, entry.contentRect.width / 1280)))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="flex flex-col gap-3 lg:sticky lg:top-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="Taille de l’aperçu">
          {(['mobile', 'ordinateur'] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`min-h-11 rounded-xl px-3 text-sm font-semibold ${mode === m ? 'bg-nuit text-white' : 'bg-white text-encre'}`}
            >
              {m === 'mobile' ? 'Téléphone' : 'Ordinateur'}
            </button>
          ))}
        </div>
        <a href={`/${slug}`} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center text-sm font-semibold text-vert-profond">
          Voir la page en ligne
        </a>
      </div>
      <p className="text-[13px] text-ardoise">Aperçu du brouillon, avec vos contenus publiés.</p>
      <div ref={box} className="overflow-hidden rounded-2xl border border-bordure bg-neige">
        {mode === 'mobile' ? (
          <iframe key={previewKey} src={`/apercu?r=${previewKey}`} title="Aperçu sur téléphone" className="mx-auto block h-[720px] w-[375px] max-w-full bg-neige" />
        ) : (
          <div style={{ height: 720 }}>
            <iframe
              key={previewKey}
              src={`/apercu?r=${previewKey}`}
              title="Aperçu sur ordinateur"
              className="block origin-top-left bg-neige"
              style={{ width: 1280, height: 720 / scale, transform: `scale(${scale})` }}
            />
          </div>
        )}
      </div>
    </div>
  )
}
