-- Migration: Enable searching and filtering registrations by Local Government Area (LGA)

create index if not exists registrations_lga_idx
  on public.registrations (lga);

create index if not exists registrations_lga_trgm_idx
  on public.registrations using gin (lga gin_trgm_ops);

drop function if exists public.admin_search_registrations(text, text, text, int, int);
drop function if exists public.admin_search_registrations(text, text, text, text, int, int);

create or replace function public.admin_search_registrations(
  p_q text default null,
  p_status text default null,
  p_state text default null,
  p_lga text default null,
  p_limit int default 25,
  p_offset int default 0
)
returns table (
  id uuid, code text, full_name text, phone_e164 text, email text,
  address text, state text, lga text, status text, admin_notes text,
  verified_at timestamptz, admin_notified_at timestamptz,
  created_at timestamptz, total_count bigint
)
language sql stable set search_path = public as $$
  with params as (
    select
      nullif(btrim(left(coalesce(p_q, ''), 60)), '') as q,
      replace(replace(replace(
        btrim(left(coalesce(p_q, ''), 60)),
        '\', '\\'
      ), '%', '\%'), '_', '\_') as q_like,
      case
        when btrim(coalesce(p_q, '')) ~ '^[0-9 +().-]{3,}$'
        then nullif(regexp_replace(regexp_replace(p_q, '[^0-9]', '', 'g'), '^(00?234|234|0)', ''), '')
        else null
      end as phone_digits
  )
  select
    r.id, r.code, r.full_name, r.phone_e164, r.email,
    r.address, r.state, r.lga, r.status, r.admin_notes,
    r.verified_at, r.admin_notified_at, r.created_at,
    count(*) over() as total_count
  from public.registrations r, params p
  where
    (p_status is null or r.status = p_status)
    and (p_state is null or r.state = p_state)
    and (p_lga is null or r.lga = p_lga)
    and (
      p.q is null
      or r.full_name ilike '%' || p.q_like || '%'
      or r.email ilike '%' || p.q_like || '%'
      or r.code ilike '%' || p.q_like || '%'
      or r.lga ilike '%' || p.q_like || '%'
      or (p.phone_digits is not null and r.phone_e164 like '%' || p.phone_digits || '%')
    )
  order by r.created_at desc
  limit greatest(1, least(coalesce(p_limit, 25), 100))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function public.admin_search_registrations(text, text, text, text, int, int) from public, anon, authenticated;
grant execute on function public.admin_search_registrations(text, text, text, text, int, int) to service_role;
