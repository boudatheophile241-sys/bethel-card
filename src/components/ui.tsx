import Link from 'next/link'
import { useId, type ComponentProps, type ReactNode } from 'react'

// Composants de base. Règles : un seul bouton principal par écran, cibles
// tactiles de 44 px minimum, contraste AA, pas d'emoji.

const base =
  'inline-flex min-h-11 items-center justify-center rounded-xl px-5 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60'

export function PrimaryButton({ className = '', ...props }: ComponentProps<'button'>) {
  return <button className={`${base} w-full bg-vert text-white hover:bg-vert-profond ${className}`} {...props} />
}

export function SecondaryButton({ className = '', ...props }: ComponentProps<'button'>) {
  return (
    <button
      className={`${base} border border-bordure bg-white text-encre hover:bg-neige ${className}`}
      {...props}
    />
  )
}

export function TextLink({ className = '', ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      className={`font-semibold text-vert-profond underline-offset-4 hover:underline ${className}`}
      {...props}
    />
  )
}

type FieldProps = ComponentProps<'input'> & {
  label: string
  name: string
  error?: string
  hint?: ReactNode
  prefix?: string
}

export function Field({ label, name, error, hint, prefix, className = '', ...props }: FieldProps) {
  // Unique même quand deux formulaires de la page ont un champ du même nom.
  const autoId = useId()
  const id = props.id ?? autoId
  const describedBy = [error ? `${id}-erreur` : null, hint ? `${id}-aide` : null].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-encre">
        {label}
      </label>
      <div
        className={`flex min-h-11 items-center rounded-xl border bg-white focus-within:border-vert ${
          error ? 'border-erreur' : 'border-bordure'
        }`}
      >
        {prefix ? <span className="pl-3.5 text-[15px] text-ardoise">{prefix}</span> : null}
        <input
          id={id}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`h-11 w-full rounded-xl bg-transparent px-3.5 text-[15px] text-encre outline-none placeholder:text-ardoise/70 ${className}`}
          {...props}
        />
      </div>
      {hint ? (
        <p id={`${id}-aide`} className="text-[13px] text-ardoise">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-erreur`} className="text-[13px] font-medium text-erreur">
          {error}
        </p>
      ) : null}
    </div>
  )
}

type SelectProps = ComponentProps<'select'> & { label: string; name: string; error?: string; children: ReactNode }

export function SelectField({ label, name, error, children, ...props }: SelectProps) {
  // Unique même quand deux formulaires de la page ont un champ du même nom.
  const autoId = useId()
  const id = props.id ?? autoId
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-encre">
        {label}
      </label>
      <select
        id={id}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-erreur` : undefined}
        className={`h-11 rounded-xl border bg-white px-3 text-[15px] text-encre ${error ? 'border-erreur' : 'border-bordure'}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p id={`${id}-erreur`} className="text-[13px] font-medium text-erreur">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'info' | 'success'; children: ReactNode }) {
  const styles = {
    error: 'bg-erreur-fond text-erreur',
    info: 'bg-nouveau-fond text-nouveau',
    success: 'bg-brume text-vert-profond',
  }[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl px-4 py-3 text-sm font-medium ${styles}`}>
      {children}
    </div>
  )
}

export function Logo({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`font-titre text-lg font-semibold tracking-tight ${onDark ? 'text-white' : 'text-encre'}`}>
      Bethel <span className={onDark ? 'text-menthe' : 'text-vert'}>Card</span>
    </span>
  )
}

/** Mise en page des écrans d'authentification : carte centrée, mobile d'abord. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center px-4 py-10 sm:py-16">
      <Link href="/" className="mb-8" aria-label="Bethel Card, accueil">
        <Logo />
      </Link>
      <div className="entree w-full max-w-md rounded-2xl border border-bordure bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-titre text-2xl font-semibold text-encre">{title}</h1>
        {subtitle ? <p className="mt-2 text-[15px] text-ardoise">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  )
}

type TextAreaProps = ComponentProps<'textarea'> & { label: string; name: string; error?: string; hint?: ReactNode }

export function TextArea({ label, name, error, hint, rows = 4, ...props }: TextAreaProps) {
  // Unique même quand deux formulaires de la page ont un champ du même nom.
  const autoId = useId()
  const id = props.id ?? autoId
  const describedBy = [error ? `${id}-erreur` : null, hint ? `${id}-aide` : null].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-encre">
        {label}
      </label>
      <textarea
        id={id}
        name={name}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`rounded-xl border bg-white px-3.5 py-2.5 text-[15px] text-encre outline-none focus:border-vert ${
          error ? 'border-erreur' : 'border-bordure'
        }`}
        {...props}
      />
      {hint ? (
        <p id={`${id}-aide`} className="text-[13px] text-ardoise">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-erreur`} className="text-[13px] font-medium text-erreur">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function Checkbox({ label, hint, ...props }: ComponentProps<'input'> & { label: string; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-vert" {...props} />
      <span className="text-[15px] text-encre">
        {label}
        {hint ? <span className="block text-[13px] text-ardoise">{hint}</span> : null}
      </span>
    </label>
  )
}

/** Publié / Brouillon : choix explicite à chaque enregistrement. */
export function PublicationChoice({ defaultValue }: { defaultValue: 'draft' | 'published' }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-semibold text-encre">Visibilité sur la page</legend>
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['published', 'Publié', 'Visible par les visiteurs'],
            ['draft', 'Brouillon', 'Visible seulement ici'],
          ] as const
        ).map(([value, title, hint]) => (
          <label
            key={value}
            className="flex min-h-11 cursor-pointer flex-col rounded-xl border border-bordure bg-white px-3.5 py-2.5 has-[:checked]:border-vert has-[:checked]:bg-brume"
          >
            <span className="flex items-center gap-2 text-[15px] font-semibold">
              <input
                type="radio"
                name="publication_status"
                value={value}
                defaultChecked={defaultValue === value}
                className="accent-vert"
              />
              {title}
            </span>
            <span className="text-[13px] text-ardoise">{hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function StatusBadge({ status }: { status: 'draft' | 'published' }) {
  return status === 'published' ? (
    <span className="rounded-full bg-brume px-2.5 py-0.5 text-[12px] font-semibold text-vert-profond">Publié</span>
  ) : (
    <span className="rounded-full bg-archive-fond px-2.5 py-0.5 text-[12px] font-semibold text-archive">Brouillon</span>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-bordure bg-white p-5 sm:p-6 ${className}`}>{children}</section>
}

export function ButtonLink({ className = '', ...props }: ComponentProps<typeof Link>) {
  return <Link className={`${base} bg-vert text-white hover:bg-vert-profond ${className}`} {...props} />
}
