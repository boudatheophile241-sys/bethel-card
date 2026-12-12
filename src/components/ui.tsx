import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'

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
  const describedBy = [error ? `${name}-erreur` : null, hint ? `${name}-aide` : null].filter(Boolean).join(' ')
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-semibold text-encre">
        {label}
      </label>
      <div
        className={`flex min-h-11 items-center rounded-xl border bg-white focus-within:border-vert ${
          error ? 'border-erreur' : 'border-bordure'
        }`}
      >
        {prefix ? <span className="pl-3.5 text-[15px] text-ardoise">{prefix}</span> : null}
        <input
          id={name}
          name={name}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          className={`h-11 w-full rounded-xl bg-transparent px-3.5 text-[15px] text-encre outline-none placeholder:text-ardoise/70 ${className}`}
          {...props}
        />
      </div>
      {hint ? (
        <p id={`${name}-aide`} className="text-[13px] text-ardoise">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${name}-erreur`} className="text-[13px] font-medium text-erreur">
          {error}
        </p>
      ) : null}
    </div>
  )
}

type SelectProps = ComponentProps<'select'> & { label: string; name: string; error?: string; children: ReactNode }

export function SelectField({ label, name, error, children, ...props }: SelectProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-semibold text-encre">
        {label}
      </label>
      <select
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-erreur` : undefined}
        className={`h-11 rounded-xl border bg-white px-3 text-[15px] text-encre ${error ? 'border-erreur' : 'border-bordure'}`}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p id={`${name}-erreur`} className="text-[13px] font-medium text-erreur">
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

export function Logo() {
  return (
    <span className="font-titre text-lg font-semibold tracking-tight text-encre">
      Bethel <span className="text-vert">Card</span>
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
      <div className="w-full max-w-md rounded-2xl border border-bordure bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-titre text-2xl font-semibold text-encre">{title}</h1>
        {subtitle ? <p className="mt-2 text-[15px] text-ardoise">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  )
}
