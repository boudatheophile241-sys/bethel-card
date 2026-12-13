-- Étape 4b : /apercu (aperçu du Studio) devient une adresse réservée.
insert into public.reserved_slugs (slug, reason) values ('apercu', 'route ou marque')
on conflict (slug) do nothing;
