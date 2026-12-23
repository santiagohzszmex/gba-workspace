-- Grana · «Marcar todas como leídas».
-- La función anterior usaba «n» como variable y como nombre de la tabla en la misma instrucción: Postgres la rechazaba
-- siempre («column reference "n" is ambiguous») y ningún aviso se marcaba en lote. Marcar uno por uno no cambia.
set lock_timeout='5s';
alter function workspace_private.workspace_read_notification_cuarzo_base(uuid,timestamptz) rename to read_notification_before_read_all;
revoke all on function workspace_private.read_notification_before_read_all(uuid,timestamptz) from public,anon,authenticated,service_role;
create function workspace_private.workspace_read_notification_cuarzo_base(p_id uuid default null,p_before timestamptz default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare changed integer;
begin
 if p_id is not null then return workspace_private.read_notification_before_read_all(p_id,p_before);end if;
 if not workspace_private.session_active() then raise exception 'Sesión revocada o cuenta suspendida' using errcode='42501';end if;
 if p_before is null or p_before>now() then raise exception 'Selecciona los avisos que quieres marcar';end if;
 update workspace_private.notifications notice set read_at=now()
  where notice.recipient_id=auth.uid() and notice.read_at is null and notice.created_at<=p_before and workspace_private.notification_visible(notice);
 get diagnostics changed=row_count;
 return jsonb_build_object('read',changed);
end;$$;
revoke all on function workspace_private.workspace_read_notification_cuarzo_base(uuid,timestamptz) from public,anon,authenticated,service_role;
reset lock_timeout;
