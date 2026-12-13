import { SCHEMA_VERSION, pageDocumentSchema, type PageDocument } from './schema'

// Mise en page par défaut : celle de la page publique de l'étape 2. Elle
// s'applique tant que l'entreprise n'a rien publié dans le Studio, et sert de
// point de départ au premier brouillon.
export const DEFAULT_PAGE_DOCUMENT: PageDocument = pageDocumentSchema.parse({
  schemaVersion: SCHEMA_VERSION,
  theme: {},
  blocks: [
    { id: 'en-tete', type: 'header' },
    { id: 'actions', type: 'actions' },
    { id: 'presentation', type: 'about' },
    { id: 'services', type: 'services' },
    { id: 'produits', type: 'products' },
    { id: 'realisations', type: 'projects' },
    { id: 'equipe', type: 'team' },
    { id: 'devis', type: 'quote' },
    { id: 'infos', type: 'practical_info' },
    { id: 'reseaux', type: 'social' },
  ],
})
