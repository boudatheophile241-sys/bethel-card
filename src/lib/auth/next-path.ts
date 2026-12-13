// Adresse de retour après connexion : uniquement des chemins internes connus,
// jamais une adresse fournie librement (redirection ouverte).
const ALLOWED = /^\/(activer\/[2-9A-HJKMNP-Z]{6}|admin(\/[a-z-]+)?)$/

export function safeNextPath(value: unknown): string | null {
  return typeof value === 'string' && ALLOWED.test(value) ? value : null
}
