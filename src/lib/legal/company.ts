// Informations légales de Bethel Digital, affichées sur les pages légales.
// À compléter par le fondateur ; une valeur absente (null) n'est jamais
// inventée : la page indique alors qu'elle est provisoire.

export const COMPANY = {
  name: 'Bethel Digital',
  city: 'Ouagadougou, Burkina Faso',
  publisher: 'Théophile Bouda',
  legalForm: null as string | null,
  rccm: null as string | null,
  ifu: null as string | null,
  address: null as string | null,
  phone: null as string | null,
  email: null as string | null,
}

export const LEGAL_UPDATED_AT = '31 décembre 2026'

export function missingCompanyInfo(c: typeof COMPANY = COMPANY): boolean {
  return [c.legalForm, c.rccm, c.ifu, c.address, c.phone, c.email].some((v) => !v)
}
