-- P16 · 27년 최종 핸디를 인간미 보정으로 반영
--
-- 모임에서 정한 27년 최종 핸디(손동현·신승민·이성남은 잠정)를
--   27년 제안 = handicap_annual.std_hc(산정안) + handicap_humanity.adj
-- 가 되도록 인간미 값으로 저장한다. 인간미 한도(−2 ~ +2)를 넘는 값은 한도로 맞춘다.
--
--   회원     산정안  목록  필요 인간미  저장 인간미  27년 제안
--   조학영     19     16      −3          −2           17   (한도 조정)
--   정기혁     20     17      −3          −2           18   (한도 조정)
--   정재욱     21     17      −4          −2           19   (한도 조정)
--   이성남     27     24      −3          −2           25   (한도 조정, 잠정)
--   신승민     25     24      −1          −1           24   (잠정)
--   손동현     24     24       0           0           24   (잠정)
--   그 외 9명은 관리자 화면에서 이미 저장한 값이 목록과 같다 (값 대조만 한다).
--
-- handicap_annual(산정안)·monthly_handicaps·점수·참석 기록은 건드리지 않는다.
-- 관리자 화면 저장(save_handicap_humanity)과 같은 테이블·같은 범위 검증을 따른다.

insert into public.handicap_humanity (year, member_id, adj, updated_by, updated_at)
select 2027, mb.id, v.adj, null, now()
from (values
  ('조학영', -2), ('정기혁', -2), ('정재욱', -2),
  ('이성남', -2), ('신승민', -1), ('손동현',  0)
) as v(name, adj)
join public.members mb on mb.name = v.name
on conflict (year, member_id) do update
   set adj = excluded.adj, updated_by = excluded.updated_by, updated_at = excluded.updated_at;

-- 검증: 15명 전원의 27년 제안이 아래 값과 같아야 한다. 하나라도 다르면 전체를 되돌린다.
do $$
declare bad text; n integer;
begin
  with expected(name, final) as (values
    ('박영진',  9), ('박재현',  9), ('정인원', 10), ('서종환', 10), ('김재헌', 13),
    ('유영보', 12), ('장효익', 14), ('고영춘', 16), ('남정곤', 16), ('조학영', 17),
    ('정기혁', 18), ('정재욱', 19), ('손동현', 24), ('신승민', 24), ('이성남', 25)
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
  if (select count(*) from public.handicap_annual where year = 2027) <> 15 then
    raise exception '2027 산정 행 수가 15가 아님';
  end if;
end $$;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- 적용 전 값: 조학영 −2(그대로), 정기혁·정재욱·이성남·신승민·손동현 없음.
-- delete from public.handicap_humanity h using public.members mb
--  where h.year = 2027 and h.member_id = mb.id and mb.name in ('정기혁','정재욱','이성남','신승민','손동현');
