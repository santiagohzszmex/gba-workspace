-- Grana ↔ Ultramar · Una pieza de una obra se abre en Ultramar con sus datos y Grana sabe en qué diseño quedó.
-- Grana deja los datos en la cuenta (gba_piece_send); Ultramar los pide con el id que llega en el enlace (gba_piece_open)
-- y avisa qué diseño es y si ya se exportó (gba_piece_save). El enlace sólo lleva el id. Aditiva; no toca nada anterior.
set lock_timeout = '5s';

create table workspace_private.piece_handoffs (
  owner_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 40000),
  design_id uuid references public.gloud_documentos (id) on delete set null,
  ready_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);
create index piece_handoffs_design on workspace_private.piece_handoffs (design_id);
alter table workspace_private.piece_handoffs enable row level security;
revoke all on table workspace_private.piece_handoffs from public, anon, authenticated;

create function workspace_private.piece_me(p_app text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'Inicia sesión otra vez.' using errcode = '28000'; end if;
  if not workspace_private.has_app_access((select auth.uid()), p_app) then
    raise exception '%', case p_app when 'ultramar' then 'Tu cuenta todavía no tiene acceso a Ultramar.' else 'Tu cuenta todavía no tiene acceso a Grana.' end using errcode = '42501';
  end if;
  return (select auth.uid());
end;$$;

-- El diseño de una pieza cuenta sólo si es de la persona, de Ultramar y no está en la papelera.
create function workspace_private.piece_design(p_owner uuid, p_design uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select g.id from public.gloud_documentos g where g.id = p_design and g.owner_id = p_owner and g.app = 'ultramar' and g.deleted_at is null;
$$;

-- Grana: deja (o pone al día) los datos de la pieza. No cambia el diseño que ya tuviera.
create function public.gba_piece_send(p_piece uuid, p_data jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := workspace_private.piece_me('grana');
begin
  perform workspace_private.piece_me('ultramar');
  if p_piece is null or p_data is null or jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 40000 then
    raise exception 'No pudimos preparar esta pieza.' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('piece:' || me::text, 0));
  if not exists (select 1 from workspace_private.piece_handoffs h where h.owner_id = me and h.id = p_piece)
    and (select count(*) from workspace_private.piece_handoffs h where h.owner_id = me) >= 1000 then
    raise exception 'Llegaste al máximo de 1000 piezas.' using errcode = 'P0001';
  end if;
  insert into workspace_private.piece_handoffs (owner_id, id, data) values (me, p_piece, p_data)
    on conflict (owner_id, id) do update set data = excluded.data, updated_at = now();
end;$$;

-- Grana: en qué va cada pieza.
create function public.gba_pieces()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := workspace_private.piece_me('grana');
begin
  return coalesce((select jsonb_agg(jsonb_build_object('piece', h.id, 'design', g.id, 'title', g.titulo, 'saved_at', g.updated_at, 'ready_at', case when g.id is not null then h.ready_at end))
    from workspace_private.piece_handoffs h
    left join public.gloud_documentos g on g.id = workspace_private.piece_design(me, h.design_id)
    where h.owner_id = me), '[]'::jsonb);
end;$$;

-- Ultramar: los datos de la pieza y su diseño, si ya tiene.
create function public.gba_piece_open(p_piece uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := workspace_private.piece_me('ultramar'); v jsonb;
begin
  select jsonb_build_object('piece', h.id, 'design', workspace_private.piece_design(me, h.design_id), 'data', h.data) into v
    from workspace_private.piece_handoffs h where h.owner_id = me and h.id = p_piece;
  if v is null then raise exception 'Esa pieza no está en tu cuenta.' using errcode = 'PT404'; end if;
  return v;
end;$$;

-- Ultramar: este diseño es el de la pieza; p_ready al exportar. Guardar después no le quita lo «lista».
create function public.gba_piece_save(p_piece uuid, p_design uuid, p_ready boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := workspace_private.piece_me('ultramar'); v jsonb;
begin
  if workspace_private.piece_design(me, p_design) is null then raise exception 'Ese diseño no está en tu cuenta.' using errcode = 'PT404'; end if;
  update workspace_private.piece_handoffs h set design_id = p_design, updated_at = now(),
      ready_at = case when coalesce(p_ready, false) then now() when h.design_id is distinct from p_design then null else h.ready_at end
    where h.owner_id = me and h.id = p_piece
    returning jsonb_build_object('piece', h.id, 'design', h.design_id, 'ready_at', h.ready_at) into v;
  if v is null then raise exception 'Esa pieza no está en tu cuenta.' using errcode = 'PT404'; end if;
  return v;
end;$$;

revoke all on function workspace_private.piece_me(text), workspace_private.piece_design(uuid, uuid) from public, anon, authenticated;
revoke all on function public.gba_piece_send(uuid, jsonb), public.gba_pieces(), public.gba_piece_open(uuid), public.gba_piece_save(uuid, uuid, boolean) from public, anon;
grant execute on function public.gba_piece_send(uuid, jsonb), public.gba_pieces(), public.gba_piece_open(uuid), public.gba_piece_save(uuid, uuid, boolean) to authenticated;
