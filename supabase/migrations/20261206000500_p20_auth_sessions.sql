-- P20 · 접속 기록: 로그인과 그 세션의 종료(로그아웃·자동 로그아웃·세션 만료)를 한 줄로
--
-- 화면(관리자 > 접속 기록)이 로그인 줄과 종료 줄을 따로 보여주던 것을 세션 한 줄로 합친다.
-- 짝 맞추기는 session_hash 로만 할 수 있어 서버에서 한다 (해시는 화면에 내보내지 않는다).
--   세션 줄    : 로그인 시각 · 종료 시각 · 종료 구분 · 접속 시간 · 로그인 기기
--   종료만 있음 : 로그인 기록이 보관 기간 밖이거나 기록 시작(2026-09-07) 전에 연 세션 → 로그인 시각 비움
--   그 외 기록  : PIN 실패 · 잠금 · PIN 초기화 → 지금처럼 한 건 한 줄
-- 기존 public.auth_events 는 그대로 둔다 (구버전 화면 호환). 읽기 전용, 데이터 변경 없음.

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

revoke all on function public.auth_sessions(integer, timestamptz, timestamptz, text, integer) from public;
grant execute on function public.auth_sessions(integer, timestamptz, timestamptz, text, integer) to anon, authenticated;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- drop function if exists public.auth_sessions(integer, timestamptz, timestamptz, text, integer);
