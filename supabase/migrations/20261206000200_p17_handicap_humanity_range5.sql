-- P17 · 인간미 범위를 −2 ~ +2 에서 −5 ~ +5 로 넓히고 27년 최종 핸디를 목록 그대로 반영
--
-- p16 에서 한도(±2)로 맞췄던 4명을 모임 목록 값 그대로 되돌린다.
--   회원     산정안  목록  인간미(p16 → p17)  27년 제안
--   조학영     19     16      −2 → −3            16
--   정기혁     20     17      −2 → −3            17
--   정재욱     21     17      −2 → −4            17
--   이성남     27     24      −2 → −3            24   (잠정)
--
-- 순서: 화면(HUMANITY_MIN/MAX = ±5)을 먼저 배포한 뒤 적용한다.
-- handicap_annual(산정안)·monthly_handicaps·점수·참석 기록은 건드리지 않는다.

-- ── 범위 제약 ────────────────────────────────────────────────────────────────
alter table public.handicap_humanity drop constraint if exists handicap_humanity_adj_check;
alter table public.handicap_humanity
  add constraint handicap_humanity_adj_check check (adj between -5 and 5);

comment on table public.handicap_humanity is
  '연도별 회원 인간미 보정(정수 -5~+5). 2027 제안 = handicap_annual.std_hc + adj.';

-- ── 저장 RPC (범위만 ±5 로, 나머지는 p13 과 같다) ────────────────────────────
create or replace function public.save_handicap_humanity(p_year integer, p_items jsonb)
returns json
language plpgsql
security definer
set search_path = pg_catalog, app, public
as $$
declare
  v_me    integer := app.current_member_id();
  v_item  jsonb;
  v_mid   integer;
  v_adj   numeric;
  v_saved integer := 0;
begin
  perform app.require_admin();

  if p_year is null or p_year < 2000 or p_year > 2100 then
    return json_build_object('ok', false, 'message', '연도가 올바르지 않습니다.');
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    return json_build_object('ok', false, 'message', '저장할 항목이 없습니다.');
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_mid := (v_item ->> 'member_id')::integer;
    if v_mid is null or not exists (
      select 1 from public.handicap_annual h where h.year = p_year and h.member_id = v_mid
    ) then
      raise exception '대상 회원이 아닙니다: %', coalesce(v_mid::text, 'null');
    end if;

    if v_item -> 'adj' is null or jsonb_typeof(v_item -> 'adj') = 'null' then
      delete from public.handicap_humanity where year = p_year and member_id = v_mid;
    else
      v_adj := (v_item ->> 'adj')::numeric;
      if v_adj <> trunc(v_adj) or v_adj < -5 or v_adj > 5 then
        raise exception '인간미는 -5 ~ +5 사이 정수여야 합니다 (회원 %: %)', v_mid, v_adj;
      end if;
      insert into public.handicap_humanity (year, member_id, adj, updated_by, updated_at)
      values (p_year, v_mid, v_adj::smallint, v_me, now())
      on conflict (year, member_id) do update
         set adj = excluded.adj, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
    end if;
    v_saved := v_saved + 1;
  end loop;

  return json_build_object('ok', true, 'saved', v_saved);
exception
  when raise_exception or invalid_text_representation or numeric_value_out_of_range then
    return json_build_object('ok', false, 'message', sqlerrm);
end;
$$;

revoke all on function public.save_handicap_humanity(integer, jsonb) from public;
grant execute on function public.save_handicap_humanity(integer, jsonb) to anon, authenticated;

-- ── 27년 인간미: 목록 그대로 ─────────────────────────────────────────────────
update public.handicap_humanity h
   set adj = v.adj, updated_by = null, updated_at = now()
  from (values ('조학영', -3), ('정기혁', -3), ('정재욱', -4), ('이성남', -3)) as v(name, adj)
  join public.members mb on mb.name = v.name
 where h.year = 2027 and h.member_id = mb.id;

-- 검증: 15명 전원의 27년 제안이 목록과 같아야 한다. 하나라도 다르면 전체를 되돌린다.
do $$
declare bad text; n integer;
begin
  with expected(name, final) as (values
    ('박영진',  9), ('박재현',  9), ('정인원', 10), ('서종환', 10), ('김재헌', 13),
    ('유영보', 12), ('장효익', 14), ('고영춘', 16), ('남정곤', 16), ('조학영', 16),
    ('정기혁', 17), ('정재욱', 17), ('손동현', 24), ('신승민', 24), ('이성남', 24)
  )
  select count(*), string_agg(e.name || ' 기대 ' || e.final || ' / 실제 ' ||
           coalesce((h.std_hc + coalesce(hu.adj, 0))::text, '없음'), ', ')
           filter (where h.std_hc is null or h.std_hc + coalesce(hu.adj, 0) <> e.final)
    into n, bad
  from expected e
  join public.members mb on mb.name = e.name
  left join public.handicap_annual h on h.year = 2027 and h.member_id = mb.id
  left join public.handicap_humanity hu on hu.year = 2027 and hu.member_id = mb.id;

  if n <> 15 then
    raise exception '대상 회원 수 불일치: %', n;
  end if;
  if bad is not null then
    raise exception '27년 제안 불일치: %', bad;
  end if;
end $$;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- update public.handicap_humanity h set adj = -2 from public.members mb
--  where h.year = 2027 and h.member_id = mb.id and mb.name in ('조학영','정기혁','정재욱','이성남');
-- alter table public.handicap_humanity drop constraint handicap_humanity_adj_check;
-- alter table public.handicap_humanity add constraint handicap_humanity_adj_check check (adj between -2 and 2);
-- 이후 p13 의 save_handicap_humanity 를 다시 실행.
