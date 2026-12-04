-- P14 · 매년 12월 당월핸디는 최근 기준핸디를 적용
--
-- 모임 규칙: 12월 모임은 누적된 ±1 을 버리고 그 해 최근 기준핸디(std_hc)로
-- 친다. 2022~2025년 12월 기록도 대부분 app_hc = std_hc 였다 (시트 운영 관행).
-- 2026년은 7월에 기준핸디를 새로 정했으므로 그 값(monthly_handicaps.std_hc)이다.
--
-- 구현: 11월 차월핸디(next_hc) = 기준핸디. 체인(이 달 next_hc = 다음 달 app_hc)을
-- 그대로 유지하면서 12월 app_hc 가 기준핸디가 된다. 12월은 app_hc = std_hc 라
-- 초기화 상태로 그 달 결과만으로 ±1 (기존 규칙 그대로).
--
--  1) recompute_next_hc_for_meeting()
--     (A) 11월이면 참석·조와 상관없이 next_hc = std_hc (2026-07 이후 달만.
--         그 전은 시트에서 옮긴 기록이라 건드리지 않는다)
--     (D) 12월에 스코어가 아직 없으면 12월 app_hc 를 11월 next_hc 로 맞춘다.
--         참석 응답만 먼저 들어온 경우 (B) 가 건너뛰어지고 (C) 가 옛 값을
--         끌어와 규칙을 되돌리는 것을 막는다. 스코어가 있으면 확정값이므로
--         손대지 않는다 (C 가 그대로 처리).
--  2) 2026-12 보정: 스코어 0건(참석 응답만)이라 Net·조·시상에 영향 없음.
--     스코어가 이미 있으면 중단한다.
--
-- 프런트 computeResults(resetToStd) 와 같은 규칙이다.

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
  v_nov boolean;
begin
  select year_month into v_ym from meetings where id = p_meeting_id;
  if v_ym is null then return; end if;

  v_next_ym := to_char(to_date(v_ym,'YYYY-MM') + interval '1 month', 'YYYY-MM');
  v_nov := right(v_ym, 2) = '11' and v_ym >= '2026-07';

  -- (A) 당월 차월핸디: 11월 → 기준핸디(12월은 기준핸디로 친다).
  --     그 외 당월핸디 = 기준핸디(초기화 상태)이거나 직전 라운드와
  --     같은 조 → ±1, 조 바뀜 → 기준핸디 복귀, 미참석·스코어 없음 → 유지
  update monthly_handicaps mh
  set next_hc = sub.next_hc
  from (
    select mh2.member_id,
      case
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

-- ── 2026-12 보정 ─────────────────────────────────────────────────────────────
-- 11월을 다시 계산하면 (A)·(D) 로 11월 next_hc 와 12월 app_hc 가 기준핸디가 되고,
-- 12월을 다시 계산하면 12월 next_hc(스코어 없음 → app_hc 유지)와 2027-01 이월이
-- 따라온다.
do $$
declare
  v_nov integer; v_dec integer;
begin
  if exists (select 1 from meeting_results mr join meetings m on m.id = mr.meeting_id
             where m.year_month = '2026-12' and mr.score is not null) then
    raise exception '2026-12 스코어가 이미 있어 12월 핸디 보정을 중단한다 (Net 이 바뀐다)';
  end if;

  select id into v_nov from meetings where year_month = '2026-11';
  select id into v_dec from meetings where year_month = '2026-12';
  if v_nov is not null then perform app.recompute_next_hc_for_meeting(v_nov, true); end if;
  if v_dec is not null then perform app.recompute_next_hc_for_meeting(v_dec, true); end if;
end;
$$;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- 함수: 20261021000700_p8_handicap_chain_from.sql 의 정의로 create or replace.
-- 데이터: 보정 전 2026-12 app_hc 가 기준핸디와 달랐던 회원(member_id: 기존 app_hc)
--   1:16, 5:18, 9:21, 12:12, 14:17, 15:25. 11월 next_hc 도 같은 값이었다.
