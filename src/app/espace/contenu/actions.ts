'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { contentChanged, isContentTable, requireEditor, type ContentTable } from '@/lib/content/server'

// Actions communes aux listes de contenu : publier / dépublier, réordonner,
// supprimer. La table vient d'une liste fermée, la page de retour aussi :
// aucune valeur du formulaire ne sert telle quelle de nom de table ou d'URL.

const LIST_PATHS: Record<ContentTable, string> = {
  services: '/espace/services',
  products: '/espace/produits',
  projects: '/espace/realisations',
  member_profiles: '/espace/equipe',
}

const idSchema = z.uuid()

function read(formData: FormData) {
  const table = String(formData.get('table') ?? '')
  const id = idSchema.safeParse(formData.get('id'))
  if (!isContentTable(table) || !id.success) throw new Error('Requête invalide.')
  return { table, id: id.data, back: LIST_PATHS[table] }
}

function quotaCode(message: string) {
  return /quota_exceeded:(\w+)/.exec(message)?.[1]
}

export async function setPublication(formData: FormData) {
  const { table, id, back } = read(formData)
  const status = formData.get('status') === 'published' ? 'published' : 'draft'
  const { membership, supabase } = await requireEditor()
  const { data, error } = await supabase
    .from(table)
    .update({ publication_status: status })
    .eq('id', id)
    .eq('organization_id', membership.organizationId)
    .select('id')
  if (error) {
    const quota = quotaCode(error.message)
    redirect(`${back}?erreur=${quota ? `quota-${quota}` : 'echec'}`)
  }
  if (!data?.length) redirect(`${back}?erreur=introuvable`)
  contentChanged(membership.organizationId)
  redirect(`${back}?message=${status === 'published' ? 'publie' : 'depublie'}`)
}

export async function moveItem(formData: FormData) {
  const { table, id, back } = read(formData)
  const direction = formData.get('direction') === 'up' ? -1 : 1
  const { membership, supabase } = await requireEditor()
  const { data: rows } = await supabase
    .from(table)
    .select('id, position')
    .eq('organization_id', membership.organizationId)
    .is('deleted_at', null)
    .order('position')
    .order('created_at')
  const list = (rows ?? []) as { id: string; position: number }[]
  const index = list.findIndex((r) => r.id === id)
  const target = index + direction
  if (index < 0 || target < 0 || target >= list.length) redirect(back)
  ;[list[index], list[target]] = [list[target], list[index]]
  for (const [position, row] of list.entries()) {
    if (row.position !== position) {
      await supabase.from(table).update({ position }).eq('id', row.id).eq('organization_id', membership.organizationId)
    }
  }
  contentChanged(membership.organizationId)
  redirect(back)
}

/** Suppression douce : l'élément disparaît de l'espace et de la page, sans être effacé. */
export async function deleteItem(formData: FormData) {
  const { table, id, back } = read(formData)
  const { membership, supabase } = await requireEditor()
  const { data, error } = await supabase
    .from(table)
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('organization_id', membership.organizationId)
    .is('deleted_at', null)
    .select('id')
  if (error || !data?.length) redirect(`${back}?erreur=echec`)
  contentChanged(membership.organizationId)
  redirect(`${back}?message=supprime`)
}
