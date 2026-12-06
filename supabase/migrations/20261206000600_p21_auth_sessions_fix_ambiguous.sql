-- P21 · auth_sessions 수정: "column reference occurred_at is ambiguous"
--
-- PL/pgSQL 에서 returns table 의 열 이름(id, occurred_at, member_id ...)은 함수 안 변수다.
-- 쿼리 안의 같은 이름(한정자 없는 occurred_at 등)과 겹쳐 호출할 때마다 42702 오류가 났다.
-- '#variable_conflict use_column' 으로 쿼리 안 이름은 열로 해석하게 한다. 나머지는 p20 과 같다.
-- 검증: 같은 이름의 변수를 둔 plpgsql 블록에서 이 쿼리를 실행해 본다 (실패하면 전체 롤백).

create or replace function public.auth_sessions(
  p_member_id integer     default null,
  p_from      timestamptz default null,
  p_to        timestamptz default null,
  p_kind      text        default null,   -- null 전체 · 'session' 접속 · 그 외 이벤트 이름
  p_limit     integer     default 300
)
returns table (
  id               bigint,        -- 세션은 로그인 기록 id, 종료만 있으면 종료 기록 id
  member_id        integer,
  member_name      text,
  kind             text,          -- 'session' | login_failed | locked | pin_reset | ...
  started_at       timestamptz,   -- 세션 로그인 시각 (종료만 있으면 null)
  ended_at         timestamptz,   -- 세션 종료 시각 (아직 없으면 null)
  end_event        text,          -- logout | idle_timeout | expired | null
  occurred_at      timestamptz,   -- 정렬·기간 기준: 로그인 시각, 없으면 종료 시각, 그 외는 발생 시각
  user_agent       text,          -- 세션은 로그인 때 기기
  duration_seconds integer,
  actor_name       text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, app, public
as $$
#variable_conflict use_column
begin
  if not app.is_admin() then
    raise exception '접속 기록은 관리자만 조회할 수 있습니다.' using errcode = '42501';
  end if;

  return query
  with ends as (
    -- 종료 기록마다 같은 세션의 가장 최근 로그인 (auth_events 의 접속 시간 계산과 같은 규칙)
    select e.id, e.member_id, e.event, e.occurred_at,
      (select l.id from app.member_auth_events l
        where l.session_hash = e.session_hash and l.event = 'login' and l.occurred_at <= e.occurred_at
        order by l.occurred_at desc limit 1) as login_id
    from app.member_auth_events e
    where e.event in ('logout', 'idle_timeout', 'expired')
      and (p_member_id is null or e.member_id = p_member_id)
  ),
  first_end as (
    select distinct on (login_id) login_id, event, occurred_at
    from ends where login_id is not null
    order by login_id, occurred_at, id
  ),
  merged as (
    select l.id, l.member_id, 'session'::text as kind,
           l.occurred_at as started_at, f.occurred_at as ended_at, f.event as end_event,
           l.occurred_at as at, l.user_agent,
           case when f.occurred_at is not null
                then ceil(extract(epoch from (f.occurred_at - l.occurred_at)))::integer end as dur,
           null::integer as actor_id
    from app.member_auth_events l
    left join first_end f on f.login_id = l.id
    where l.event = 'login'
      and (p_member_id is null or l.member_id = p_member_id)
    union all
    select e.id, e.member_id, 'session', null, e.occurred_at, e.event, e.occurred_at, null, null, null
    from ends e where e.login_id is null
    union all
    select o.id, o.member_id, o.event, null, null, null, o.occurred_at, o.user_agent, null, o.actor_member_id
    from app.member_auth_events o
    where o.event not in ('login', 'logout', 'idle_timeout', 'expired')
      and (p_member_id is null or o.member_id = p_member_id)
  )
  select x.id, x.member_id, m.name::text, x.kind, x.started_at, x.ended_at, x.end_event,
         x.at, x.user_agent, x.dur, a.name::text
  from merged x
  join public.members m on m.id = x.member_id
  left join public.members a on a.id = x.actor_id
  where (p_from is null or x.at >= p_from)
    and (p_to   is null or x.at <  p_to)
    and (p_kind is null or x.kind = p_kind)
  order by x.at desc, x.id desc
  limit greatest(1, least(coalesce(p_limit, 300), 1000));
end;
$$;

-- 검증: 함수와 같은 이름 해석 조건에서 실행되는지
do $$
#variable_conflict use_column
declare
  id bigint; member_id integer; member_name text; kind text; started_at timestamptz; ended_at timestamptz;
  end_event text; occurred_at timestamptz; user_agent text; duration_seconds integer; actor_name text;
  p_member_id integer := null; p_from timestamptz := null; p_to timestamptz := null; p_kind text := null;
  n integer;
begin
  select count(*) into n from (   with ends as (
    -- 종료 기록마다 같은 세션의 가장 최근 로그인 (auth_events 의 접속 시간 계산과 같은 규칙)
    select e.id, e.member_id, e.event, e.occurred_at,
      (select l.id from app.member_auth_events l
        where l.session_hash = e.session_hash and l.event = 'login' and l.occurred_at <= e.occurred_at
        order by l.occurred_at desc limit 1) as login_id
    from app.member_auth_events e
    where e.event in ('logout', 'idle_timeout', 'expired')
      and (p_member_id is null or e.member_id = p_member_id)
  ),
  first_end as (
    select distinct on (login_id) login_id, event, occurred_at
    from ends where login_id is not null
    order by login_id, occurred_at, id
  ),
  merged as (
    select l.id, l.member_id, 'session'::text as kind,
           l.occurred_at as started_at, f.occurred_at as ended_at, f.event as end_event,
           l.occurred_at as at, l.user_agent,
           case when f.occurred_at is not null
                then ceil(extract(epoch from (f.occurred_at - l.occurred_at)))::integer end as dur,
           null::integer as actor_id
    from app.member_auth_events l
    left join first_end f on f.login_id = l.id
    where l.event = 'login'
      and (p_member_id is null or l.member_id = p_member_id)
    union all
    select e.id, e.member_id, 'session', null, e.occurred_at, e.event, e.occurred_at, null, null, null
    from ends e where e.login_id is null
    union all
    select o.id, o.member_id, o.event, null, null, null, o.occurred_at, o.user_agent, null, o.actor_member_id
    from app.member_auth_events o
    where o.event not in ('login', 'logout', 'idle_timeout', 'expired')
      and (p_member_id is null or o.member_id = p_member_id)
  )
  select x.id, x.member_id, m.name::text, x.kind, x.started_at, x.ended_at, x.end_event,
         x.at, x.user_agent, x.dur, a.name::text
  from merged x
  join public.members m on m.id = x.member_id
  left join public.members a on a.id = x.actor_id
  where (p_from is null or x.at >= p_from)
    and (p_to   is null or x.at <  p_to)
    and (p_kind is null or x.kind = p_kind)
  order by x.at desc, x.id desc
   ) t;
  if n = 0 and exists (select 1 from app.member_auth_events) then
    raise exception 'auth_sessions 결과가 비어 있음';
  end if;
end $$;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- 20261206000500_p20_auth_sessions.sql 의 정의로 다시 create or replace (단, 그 정의는 오류가 난다).
