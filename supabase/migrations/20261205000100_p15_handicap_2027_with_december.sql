-- P15 · 2027 기준핸디 (안) 재산정: 2026-12 모임(12/5, 로얄 자카르타)까지 포함
--
-- 산식·상수는 그대로다 (지시서 산식, 기준점 6.2, 시상 계수 ×6, 한도 −2/+3·표본 부족 ±1).
-- 바뀌는 것은 산출 창과 A 구간뿐이다.
--   산출 창 : 2025-07 ~ 2026-11  →  2025-07 ~ 2026-12 (18개 모임)
--   구간 A  : 2026-06 ~ 2026-11  →  2026-06 ~ 2026-12 (가중 1.00. B 0.50 · C 0.25 는 그대로)
--   참석률 분모 : 2026년 명부 등재 모임 11 → 12 (박재현 10 → 11, 이성남 3 그대로)
--   코스 난이도 : 로얄 자카르타(1회, 가중적용치 −0.1) 추가. 레인보우 +0.1 → +0.2, 구눙굴리스 −1.3 → −1.2
--
-- 기존 초안을 같은 계산기로 다시 계산하면 15명 전 항목이 일치함을 확인한 뒤 창만 넓혀 산출했다.
-- 기준핸디 변경 6명 : 박영진 9→8, 박재현 11→10, 유영보 14→13, 김재헌 12→13, 장효익 15→16, 고영춘 16→17.
-- 총합 252 유지. handicap_annual 2027 draft 행만 갱신한다 (점수·참석 기록은 읽기만 함).
-- 이성남은 12월 이전 휴면이라 값이 같다 (증감 6.12 는 기존 저장값 유지).
-- 반올림은 0.5 올림. 남정곤 가중평균 23.65 → 23.7, 산출 18.0, 증감 +3.00 (한도와 같아 한도 적용 아님).

update public.handicap_annual h
set std_hc      = v.std,
    w_sum       = v.w_sum,
    w_avg       = v.w_avg,
    avg_a       = v.a,
    avg_b       = v.b,
    avg_c       = v.c,
    award_adj   = v.award,
    calc_hc     = v.calc,
    attend_rate = v.rate,
    apply_rate  = v.apply,
    raw_delta   = v.raw,
    final_delta = v.final,
    capped      = v.capped,
    low_sample  = v.low,
    w_win       = v.w_win,
    w_med       = v.w_med,
    w_host      = v.w_host,
    award_raw   = v.award_raw,
    updated_at  = now()
from (values
  ('박영진', 10, 8, 9.50, 15.4, 15.0, 14.7, 18.0, -0.71, 8.5, 83.3, 1.00, -1.51, -1.51, false, false, 0.50, 4.00, 0.25, -1.125),
  ('정인원', 12, 10, 7.50, 17.0, 16.3, 24.2, 17.4, -1.00, 9.8, 58.3, 0.70, -1.54, -1.54, false, false, 2.00, 1.25, 0.00, -1.313),
  ('박재현', 11, 10, 8.00, 16.7, 16.3, 19.0, 15.8, -0.28, 10.2, 90.9, 1.00, -0.78, -0.78, false, false, 0.25, 3.00, 1.00, -0.375),
  ('서종환', 13, 11, 10.00, 17.4, 17.2, 15.7, 20.8, -0.60, 10.6, 91.7, 1.00, -2.40, -2.00, true, false, 1.25, 1.50, 0.00, -1.000),
  ('김재헌', 14, 13, 9.00, 19.8, 19.4, 21.5, 18.9, -0.46, 13.1, 83.3, 1.00, -0.86, -0.86, false, false, 2.25, 0.25, 1.00, -0.688),
  ('유영보', 15, 13, 10.50, 19.6, 19.9, 18.1, 20.9, -0.29, 13.1, 100.0, 1.00, -1.89, -1.89, false, false, 1.75, 0.50, 1.00, -0.500),
  ('장효익', 14, 16, 9.75, 21.7, 21.6, 22.5, 21.3, 0.00, 15.5, 83.3, 1.00, 1.50, 1.50, false, false, 0.50, 0.00, 0.50, 0.000),
  ('고영춘', 17, 17, 9.75, 23.3, 24.6, 19.3, 21.7, 0.38, 17.5, 91.7, 1.00, 0.48, 0.48, false, false, 0.50, 0.50, 2.00, 0.625),
  ('남정곤', 15, 18, 9.00, 23.7, 23.5, 24.2, null::numeric, 0.50, 18.0, 91.7, 1.00, 3.00, 3.00, false, false, 0.00, 0.00, 1.50, 0.750),
  ('조학영', 19, 19, 9.50, 25.2, 25.5, 23.6, 26.1, -0.16, 18.8, 83.3, 1.00, -0.16, -0.16, false, false, 1.00, 0.00, 0.50, -0.250),
  ('정기혁', 20, 20, 10.50, 26.1, 25.5, 27.2, 27.1, -0.07, 19.8, 91.7, 1.00, -0.17, -0.17, false, false, 1.00, 0.00, 0.75, -0.125),
  ('정재욱', 18, 21, 10.75, 27.6, 28.3, 24.9, 28.9, 0.49, 21.9, 100.0, 1.00, 3.89, 3.00, true, false, 0.00, 0.00, 1.75, 0.875),
  ('손동현', 24, 24, 2.50, 29.7, null::numeric, 29.0, 32.5, 0.00, 23.5, 41.7, 0.50, -0.25, -0.25, false, true, 0.00, 0.00, 0.00, 0.000),
  ('신승민', 24, 25, 2.00, 34.6, 36.2, 33.0, null::numeric, 0.00, 28.4, 25.0, 0.50, 2.20, 1.00, true, true, 0.00, 0.00, 0.00, 0.000),
  ('이성남', 26, 27, 2.00, 40.2, null::numeric, 44.0, 36.5, 0.75, 34.8, 66.7, 0.70, 6.12, 1.00, true, true, 0.00, 0.00, 0.50, 0.250)
) as v(name, prev, std, w_sum, w_avg, a, b, c, award, calc, rate, apply, raw, final, capped, low, w_win, w_med, w_host, award_raw)
join public.members mb on mb.name = v.name
where h.year = 2027 and h.status = 'draft' and h.member_id = mb.id and h.prev_std_hc = v.prev;

-- 검증. 어긋나면 마이그레이션 전체가 롤백된다.
do $$
declare n int; s int; bad text;
begin
  select count(*), sum(std_hc) into n, s
  from public.handicap_annual where year = 2027 and w_sum is not null;
  if n <> 15 or s <> 252 then raise exception '2027 행 수·총합 불일치: %, %', n, s; end if;

  -- 15명 전원이 이번 값으로 바뀌었는지 (박영진 8 · 정재욱 w_sum 10.75 로 표본 확인)
  if (select count(*) from public.handicap_annual h join public.members mb on mb.id = h.member_id
      where h.year = 2027 and ((mb.name = '박영진' and h.std_hc = 8) or (mb.name = '정재욱' and h.w_sum = 10.75))) <> 2 then
    raise exception '2027 갱신 대상 행을 찾지 못함';
  end if;

  -- ⑧ 2026 기준 + 최종 증감 (0.5 올림) = 2027 기준
  select string_agg(member_id::text, ',') into bad from public.handicap_annual
  where year = 2027 and floor(prev_std_hc + final_delta + 0.5) <> std_hc;
  if bad is not null then raise exception '증감과 기준핸디 불일치: %', bad; end if;

  -- ⑤ 시상보정 = 원점수 ÷ 가중 라운드 × 6 (±1.0)
  select string_agg(member_id::text, ',') into bad from public.handicap_annual
  where year = 2027 and abs(greatest(-1, least(1, award_raw / w_sum * 6)) - award_adj) > 0.011;
  if bad is not null then raise exception '시상보정 불일치: %', bad; end if;
end $$;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- 이전 값: 20261108000200_p10_handicap_annual_seed.sql 의 2027 행 + p12(증감 둘째 자리)
-- + p10_handicap_award_detail(시상 횟수, 구간 A 2026-06~11). 같은 방식으로 update 한다.
