-- P18 · 27년 기준핸디 확정·적용 (2026.12.5(토) 연말모임 확정)
--
-- 모임 규칙: 새해 기준핸디가 확정되면 1월은 새 기준핸디로 시작한다.
--   2027-01 기준핸디(std_hc) = 당월핸디(app_hc) = 27년 확정 기준핸디
--   27년 확정 기준핸디 = handicap_annual.std_hc(산정) + handicap_humanity.adj(인간미)
--   체인을 잇기 위해 2026-12 차월핸디(next_hc)도 같은 값. 2월부터는 기존 ±1 로직.
-- 2025 → 2026 경계도 같은 모양이었다 (2025-12 next_hc = 2026-01 std_hc = app_hc).
--
--  1) recompute_next_hc_for_meeting() 에 연말 규칙 추가 (p14 정의 + 아래 두 줄)
--     (A) 12월(2026-12 이후)이고 다음 해 기준핸디가 확정이면, 참석·조와 상관없이
--         next_hc = 다음 해 확정 기준핸디. 확정 전이면 기존 규칙 그대로.
--     (E) 이월(B) 직후, 1월 스코어가 아직 없으면 1월 std_hc 도 확정 기준핸디로.
--     12월 결과를 다시 저장해도 1월이 ±1 값으로 되돌아가지 않게 한다.
--  2) handicap_annual 2027 → status 'confirmed'
--  3) 2026-12 모임을 다시 계산해 12월 next_hc · 2027-01 std_hc·app_hc 를 맞춘다.
--     12월 스코어·당월핸디·Net·조·시상은 건드리지 않는다 (검증으로 확인).

create or replace function app.recompute_next_hc_for_meeting(
  p_meeting_id integer,
  p_carry      boolean default true   -- false = 삭제 뒤: 다음 달 이월(B)은 하지 않는다
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ym text; v_next_ym text;
  v_nov boolean; v_dec boolean; v_next_year integer;
begin
  select year_month into v_ym from meetings where id = p_meeting_id;
  if v_ym is null then return; end if;

  v_next_ym := to_char(to_date(v_ym,'YYYY-MM') + interval '1 month', 'YYYY-MM');
  v_nov := right(v_ym, 2) = '11' and v_ym >= '2026-07';
  v_dec := right(v_ym, 2) = '12' and v_ym >= '2026-12';
  v_next_year := left(v_ym, 4)::integer + 1;

  -- (A) 당월 차월핸디: 12월 + 다음 해 확정 → 새 기준핸디, 11월 → 기준핸디,
  --     그 외 당월핸디 = 기준핸디(초기화 상태)이거나 직전 라운드와
  --     같은 조 → ±1, 조 바뀜 → 기준핸디 복귀, 미참석·스코어 없음 → 유지
  update monthly_handicaps mh
  set next_hc = sub.next_hc
  from (
    select mh2.member_id,
      case
        when v_dec and ny.std_hc is not null then ny.std_hc
        when v_nov then mh2.std_hc
        when r.attended is true and r.score is not null and r.score > 0 and r.result_group is not null then
          case
            when mh2.app_hc = mh2.std_hc or (pg.result_group is not null and pg.result_group = r.result_group)
            then case when r.result_group = '1등조' then mh2.app_hc - 1 else mh2.app_hc + 1 end
            else mh2.std_hc
          end
        else mh2.app_hc
      end as next_hc
    from monthly_handicaps mh2
    left join meeting_results r on r.meeting_id = p_meeting_id and r.member_id = mh2.member_id
    -- 다음 해 확정 기준핸디 (산정 + 인간미). 확정 전·대상 아님이면 null.
    left join lateral (
      select h.std_hc + coalesce(hu.adj, 0) as std_hc
      from handicap_annual h
      left join handicap_humanity hu on hu.year = h.year and hu.member_id = h.member_id
      where v_dec and h.year = v_next_year and h.member_id = mh2.member_id and h.status = 'confirmed'
    ) ny on true
    -- 직전 라운드의 조: 불참·미기록으로 조가 없던 달은 건너뛴다.
    left join lateral (
      select r2.result_group
      from meeting_results r2
      join meetings m2 on m2.id = r2.meeting_id
      where r2.member_id = mh2.member_id
        and m2.year_month < v_ym
        and r2.result_group is not null
      order by m2.year_month desc
      limit 1
    ) pg on true
    where mh2.year_month = v_ym
  ) sub
  where mh.member_id = sub.member_id and mh.year_month = v_ym;

  -- (B) 다음 달 미시행 시 당월핸디 이월 생성/갱신
  if p_carry
     and not exists (select 1 from meeting_results mr join meetings m on m.id = mr.meeting_id where m.year_month = v_next_ym) then
    update monthly_handicaps nm set app_hc = cm.next_hc
    from monthly_handicaps cm
    where cm.year_month = v_ym and cm.next_hc is not null
      and nm.year_month = v_next_ym and nm.member_id = cm.member_id;
    insert into monthly_handicaps (member_id, year_month, std_hc, app_hc, next_hc)
    select cm.member_id, v_next_ym, cm.std_hc, cm.next_hc, null
    from monthly_handicaps cm
    where cm.year_month = v_ym and cm.next_hc is not null
      and not exists (select 1 from monthly_handicaps x where x.member_id = cm.member_id and x.year_month = v_next_ym);

    -- (E) 12월 → 1월: 다음 해 기준핸디가 확정이면 1월 기준핸디도 그 값.
    --     당월핸디는 (A)·(B) 로 이미 같은 값이라 1월은 초기화 상태로 시작한다.
    if v_dec then
      update monthly_handicaps nm
         set std_hc = h.std_hc + coalesce(hu.adj, 0)
      from handicap_annual h
      left join handicap_humanity hu on hu.year = h.year and hu.member_id = h.member_id
      where nm.year_month = v_next_ym
        and h.year = v_next_year and h.status = 'confirmed' and h.member_id = nm.member_id
        and nm.std_hc is distinct from h.std_hc + coalesce(hu.adj, 0);
    end if;
  end if;

  -- (D) 11월 → 12월: 12월 스코어가 아직 없으면(참석 응답만 있어도) 12월
  --     당월핸디를 기준핸디(= 11월 next_hc)로 맞춘다.
  if v_nov and p_carry
     and not exists (select 1 from meeting_results mr join meetings m on m.id = mr.meeting_id
                     where m.year_month = v_next_ym and mr.score is not null) then
    update monthly_handicaps nm set app_hc = cm.next_hc
    from monthly_handicaps cm
    where cm.year_month = v_ym and cm.next_hc is not null
      and nm.year_month = v_next_ym and nm.member_id = cm.member_id
      and nm.app_hc is distinct from cm.next_hc;
  end if;

  -- (C) 다음 달 결과가 이미 있으면(B 를 건너뛴 경우) 다음 달 당월핸디가 확정값
  --     이다 — 그 달 Net 이 이미 그 값으로 계산됐다. 당월 차월핸디를 거기에
  --     맞춰 체인을 끊지 않는다. 다음 달 핸디를 바꾸려면 다음 달을 직접 고친다.
  --     2026-07 전 기록은 체인 대상이 아니다 (재설정 달마다 어긋나는 게 정상).
  if v_ym >= '2026-07'
     and exists (select 1 from meeting_results mr join meetings m on m.id = mr.meeting_id where m.year_month = v_next_ym) then
    update monthly_handicaps cm set next_hc = nm.app_hc
    from monthly_handicaps nm
    where cm.year_month = v_ym
      and nm.year_month = v_next_ym and nm.member_id = cm.member_id
      and nm.app_hc is not null
      and cm.next_hc is distinct from nm.app_hc;
  end if;
end;
$$;

-- ── 27년 확정 · 적용 ─────────────────────────────────────────────────────────
do $$
declare
  v_dec integer;
  v_before text; v_after text; bad text; n integer;
begin
  if exists (select 1 from meeting_results mr join meetings m on m.id = mr.meeting_id
             where m.year_month = '2027-01') then
    raise exception '2027-01 결과가 이미 있어 중단한다 (1월 Net 이 바뀐다)';
  end if;
  select id into v_dec from meetings where year_month = '2026-12';
  if v_dec is null then
    raise exception '2026-12 모임이 없음';
  end if;

  -- 12월 실제 기록(참석·스코어·조·시상·기준·당월핸디, Net = 스코어 − 당월) 스냅숏: 적용 후 같아야 한다.
  select string_agg(concat_ws(':', r.member_id, r.attended, r.score, r.result_group, r.result_rank, mh.std_hc, mh.app_hc), ',' order by r.member_id)
    into v_before
  from meeting_results r
  left join monthly_handicaps mh on mh.member_id = r.member_id and mh.year_month = '2026-12'
  where r.meeting_id = v_dec;

  update public.handicap_annual set status = 'confirmed', updated_at = now()
   where year = 2027 and status = 'draft';

  perform app.recompute_next_hc_for_meeting(v_dec, true);

  select string_agg(concat_ws(':', r.member_id, r.attended, r.score, r.result_group, r.result_rank, mh.std_hc, mh.app_hc), ',' order by r.member_id)
    into v_after
  from meeting_results r
  left join monthly_handicaps mh on mh.member_id = r.member_id and mh.year_month = '2026-12'
  where r.meeting_id = v_dec;
  if v_before is distinct from v_after then
    raise exception '2026-12 실제 기록이 바뀜 — 중단';
  end if;

  -- 15명 전원: 12월 next_hc = 1월 std_hc = 1월 app_hc = 확정 기준핸디(목록)
  with expected(name, final) as (values
    ('박영진',  9), ('박재현',  9), ('정인원', 10), ('서종환', 10), ('김재헌', 13),
    ('유영보', 12), ('장효익', 14), ('고영춘', 16), ('남정곤', 16), ('조학영', 16),
    ('정기혁', 17), ('정재욱', 17), ('손동현', 24), ('신승민', 24), ('이성남', 24)
  )
  select count(*), string_agg(e.name || ' 기대 ' || e.final || ' / 12월 차월 ' || coalesce(d.next_hc::text, '없음')
           || ' · 1월 기준 ' || coalesce(j.std_hc::text, '없음') || ' · 1월 당월 ' || coalesce(j.app_hc::text, '없음'), ', ')
           filter (where d.next_hc is distinct from e.final or j.std_hc is distinct from e.final or j.app_hc is distinct from e.final)
    into n, bad
  from expected e
  join public.members mb on mb.name = e.name
  left join public.monthly_handicaps d on d.member_id = mb.id and d.year_month = '2026-12'
  left join public.monthly_handicaps j on j.member_id = mb.id and j.year_month = '2027-01';

  if n <> 15 then raise exception '대상 회원 수 불일치: %', n; end if;
  if bad is not null then raise exception '적용 불일치: %', bad; end if;
  if (select count(*) from public.handicap_annual where year = 2027 and status = 'confirmed') <> 15 then
    raise exception '2027 확정 행 수가 15가 아님';
  end if;
end $$;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- 함수: 20261204000100_p14_december_std_hc.sql 의 정의로 create or replace.
-- update public.handicap_annual set status = 'draft' where year = 2027;
-- 적용 전 값 (회원: 12월 next_hc / 1월 std_hc / 1월 app_hc) — 1월 std 는 26년 기준, app = 12월 next:
--   고영춘 18/17/18, 김재헌 15/14/15, 남정곤 16/15/16, 박영진 9/10/9, 박재현 10/11/10,
--   서종환 12/13/12, 손동현 24/24/24, 신승민 24/24/24, 유영보 14/15/14, 이성남 26/26/26,
--   장효익 15/14/15, 정기혁 19/20/19, 정인원 11/12/11, 정재욱 19/18/19, 조학영 20/19/20
