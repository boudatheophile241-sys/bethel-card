-- Correction de l'étape 6a : confirmation d'une activation.
-- L'échéance affichée était comparée à la microseconde près. Une nouvelle
-- période ou une montée en gamme commence « maintenant » : son échéance
-- changeait entre l'aperçu et la confirmation, donc toujours refusée.
-- On compare désormais ce qui décrit la situation : la nature de l'opération,
-- l'abonnement payé en cours et le début de période, avec une heure de marge
-- (durée de validité de l'aperçu). Un double envoi ou l'action d'un autre
-- agent change la nature, l'abonnement ou le début d'au moins un mois.

drop function public.grant_subscription(uuid, text, public.billing_period, integer, public.collection_method, integer, text, text, timestamptz);

create function public.grant_subscription(
  p_org uuid,
  p_plan text,
  p_period public.billing_period,
  p_count integer,
  p_method public.collection_method,
  p_amount_collected integer,
  p_reference text,
  p_note text,
  p_expected_kind text,
  p_expected_starts_at timestamptz,
  p_expected_current uuid
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_preview jsonb;
  v_cur public.subscriptions;
  v_sub uuid;
  v_previous jsonb;
  v_grant uuid;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_reference text := nullif(btrim(coalesce(p_reference, '')), '');
begin
  if not private.is_staff(array['super_admin', 'operations']::public.staff_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_note is null or char_length(v_note) < 3 or char_length(v_note) > 500 then
    raise exception 'invalid_note' using errcode = 'P0001';
  end if;
  if v_reference is not null and char_length(v_reference) > 80 then
    raise exception 'invalid_reference' using errcode = 'P0001';
  end if;
  if p_method is null then
    raise exception 'invalid_method' using errcode = 'P0001';
  end if;
  if p_amount_collected is not null and (p_amount_collected < 0 or p_amount_collected > 100000000) then
    raise exception 'invalid_amount' using errcode = 'P0001';
  end if;
  perform 1 from public.organizations where id = p_org and deleted_at is null for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;

  perform private.refresh_subscription_statuses(p_org);
  v_preview := private.grant_preview(p_org, p_plan, p_period, p_count);
  if p_expected_kind is null
     or p_expected_starts_at is null
     or v_preview ->> 'kind' <> p_expected_kind
     or (v_preview ->> 'current_id')::uuid is distinct from p_expected_current
     or abs(extract(epoch from ((v_preview ->> 'starts_at')::timestamptz - p_expected_starts_at))) > 3600 then
    raise exception 'stale_preview' using errcode = 'P0001';
  end if;

  select * into v_cur
    from public.subscriptions
   where organization_id = p_org and status in ('trialing', 'active', 'past_due')
   order by current_period_end desc
   limit 1
   for update;
  if v_cur.id is not null then
    v_previous := jsonb_build_object(
      'id', v_cur.id, 'plan_code', v_cur.plan_code, 'billing_period', v_cur.billing_period,
      'status', v_cur.status, 'current_period_end', v_cur.current_period_end
    );
  end if;

  if v_preview ->> 'kind' = 'extension' then
    update public.subscriptions
       set current_period_end = (v_preview ->> 'ends_at')::timestamptz,
           billing_period = p_period,
           status = 'active',
           cancel_at_period_end = false,
           renewal_reminder_sent_at = null
     where id = v_cur.id;
    v_sub := v_cur.id;
  else
    if v_cur.id is not null then
      update public.subscriptions set status = 'canceled' where id = v_cur.id;
    end if;
    insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end)
    values (p_org, p_plan, p_period, 'active', (v_preview ->> 'starts_at')::timestamptz, (v_preview ->> 'ends_at')::timestamptz)
    returning id into v_sub;
  end if;

  insert into public.subscription_grants (
    organization_id, subscription_id, kind, plan_code, billing_period, period_count, starts_at, ends_at,
    indicative_amount, amount_collected, method, reference, note, previous, granted_by
  )
  values (
    p_org, v_sub, v_preview ->> 'kind', p_plan, p_period, p_count,
    (v_preview ->> 'starts_at')::timestamptz, (v_preview ->> 'ends_at')::timestamptz,
    (v_preview ->> 'amount')::integer, p_amount_collected, p_method, v_reference, v_note, v_previous, (select auth.uid())
  )
  returning id into v_grant;

  perform private.write_staff_audit(
    'subscription.granted', p_org, 'subscription_grants', v_grant::text,
    jsonb_build_object(
      'kind', v_preview ->> 'kind', 'plan', p_plan, 'period', p_period, 'count', p_count,
      'ends_at', v_preview ->> 'ends_at', 'method', p_method, 'amount_collected', p_amount_collected
    )
  );

  return jsonb_build_object('grant_id', v_grant, 'kind', v_preview ->> 'kind', 'ends_at', v_preview ->> 'ends_at');
end;
$$;

revoke all on function public.grant_subscription(uuid, text, public.billing_period, integer, public.collection_method, integer, text, text, text, timestamptz, uuid) from public, anon;
grant execute on function public.grant_subscription(uuid, text, public.billing_period, integer, public.collection_method, integer, text, text, text, timestamptz, uuid) to authenticated;
