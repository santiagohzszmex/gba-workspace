-- Grana · avisos más rápidos, con las mismas reglas.
-- Quién ve cada aviso lo sigue decidiendo `notification_visible`: esta migración no la toca. Cambia cuántas veces se pregunta:
-- - antes, dos veces por cada aviso sin leer (para contarlos y para la lista); ahora, una vez por cada caso distinto;
-- - dos avisos son el mismo caso si sólo cambian en lo que la regla no mira: título, texto, quién lo hizo, cuándo y si ya se leyó.
--   La clave quita esas columnas y conserva todas las demás, así que una columna nueva cuenta sola;
-- - los avisos ya leídos sólo se revisan hasta juntar los 60 de la lista;
-- - los avisos de fechas ya creados se descartan antes de revisar permisos.
set lock_timeout = '5s';

alter function workspace_private.notifications_before_artist() rename to notifications_before_speed;
create function workspace_private.notifications_before_artist() returns jsonb
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare notice workspace_private.notifications; rule text; known jsonb := '{}'; seen boolean; shown uuid[] := '{}'; unread integer := 0; rows jsonb;
begin
  if not workspace_private.session_active() then raise exception 'Sesión revocada o cuenta suspendida' using errcode = '42501'; end if;
  perform workspace_private.queue_deadline_notices();
  for notice in select x.* from workspace_private.notifications x where x.recipient_id = auth.uid() order by x.created_at desc, x.id loop
    continue when notice.read_at is not null and cardinality(shown) >= 60;
    -- `event_key` de la auditoría es un folio único que la regla no usa; en los demás (fechas) sí importa.
    rule := md5((to_jsonb(notice) - array['id', 'title', 'body', 'actor_id', 'created_at', 'read_at']
      - case when notice.event_key like 'audit:%' then 'event_key' else '' end)::text);
    seen := (known ->> rule)::boolean;
    if seen is null then
      seen := coalesce(workspace_private.notification_visible(notice), false);
      known := known || jsonb_build_object(rule, seen);
    end if;
    continue when not seen;
    if notice.read_at is null then unread := unread + 1; end if;
    if cardinality(shown) < 60 then shown := shown || notice.id; end if;
  end loop;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc, x.id), '[]') into rows from (
    select n.id, n.event_type, n.title, n.body, n.project_id, n.deliverable_id, n.reference_id, n.support_id, n.delivery_id, n.anchor_id, n.created_at, n.read_at, p.title as edition_title
    from workspace_private.notifications n left join public.workspace_projects p on p.id = n.project_id where n.id = any (shown)) x;
  return jsonb_build_object('items', rows, 'unread_count', unread, 'fetched_at', now());
end;$$;

alter function workspace_private.queue_deadline_notices() rename to queue_deadline_notices_before_speed;
create function workspace_private.queue_deadline_notices() returns void
language plpgsql security definer set search_path = pg_catalog, pg_temp as $$
declare t record;
begin
  for t in
    with due as materialized (
      select d.id, d.unit_id, d.project_id, d.area_id, d.title, d.due_at, d.responsible_id, d.collaborator_ids,
        'deadline:' || d.id || ':' || d.due_at::text || ':' || case when d.due_at < now() then 'late' else 'soon' end as notice_key
      from public.workspace_deliverables d
      where d.due_at <= now() + interval '24 hours' and d.due_at > now() - interval '7 days' and d.state not in ('published', 'archived', 'area_approved', 'qa_approved')
    ), pending as materialized (
      select due.* from due where not exists (select 1 from workspace_private.notifications n where n.recipient_id = auth.uid() and n.event_key = due.notice_key)
    )
    select p.* from pending p
    where workspace_private.member(p.unit_id) and workspace_private.can_read_task(p.id)
      and (p.responsible_id = auth.uid() or auth.uid() = any (p.collaborator_ids) or workspace_private.allowed('task.assign', p.unit_id, p.project_id, p.area_id, p.id))
    order by p.due_at limit 200
  loop
    insert into workspace_private.notifications (recipient_id, unit_id, project_id, area_id, deliverable_id, event_key, event_type, title, body, permission_keys, personal)
    values (auth.uid(), t.unit_id, t.project_id, t.area_id, t.id, t.notice_key, 'deadline', case when t.due_at < now() then 'Una entrega tiene retraso' else 'Entrega en las próximas 24 horas' end,
      t.title, array['task.assign'], t.responsible_id = auth.uid() or auth.uid() = any (t.collaborator_ids))
    on conflict (recipient_id, event_key) do nothing;
  end loop;
end;$$;

revoke all on function workspace_private.notifications_before_artist(), workspace_private.notifications_before_speed(),
  workspace_private.queue_deadline_notices(), workspace_private.queue_deadline_notices_before_speed() from public, anon, authenticated, service_role;
reset lock_timeout;
notify pgrst, 'reload schema';
