-- P22 · Winner·Medalist 월 1명 (2027-01-02 결정)
--
-- 한 모임(meeting_id)에 Winner·Medalist 는 각각 한 명만 둔다. 화면(MonthlyTable)은
-- 직접 지정 시 기존 수상자를 비우고 중복 저장을 막지만, 서버에도 같은 규칙을 둬
-- 다른 경로(구버전 화면·직접 쓰기)로 중복이 들어오지 않게 한다. Host 는 이미
-- save_meeting_results 의 multiple_hosts 검사와 Host 단일 소스(P8)로 관리한다.
--
-- 제약 형태 : 지연(DEFERRABLE INITIALLY DEFERRED) 배제 제약.
--   save_meeting_results 는 한 문장(insert … on conflict do update)으로 여러 행을 쓴다.
--   Winner 를 A → B 로 옮기는 저장은 행 순서에 따라 잠시 두 명이 될 수 있어,
--   즉시 검사하는 부분 유일 인덱스는 정상 저장을 막을 수 있다. 트랜잭션 끝에서 검사한다.
--   (on conflict 의 중재 대상은 (meeting_id, member_id) 이므로 지연 제약과 충돌 없음)
--
-- 기존 기록 : 운영 기록은 고치지 않는다. 중복이 이미 있으면 아래 검사에서 중단하고
--   해당 달을 알려 준다 — 관리자가 화면에서 한 명만 남겨 저장한 뒤 다시 적용한다.

do $$
declare
  v_dups text;
begin
  select string_agg(format('%s %s %s명', m.year_month, d.result_rank, d.n), ', ' order by m.year_month, d.result_rank)
    into v_dups
  from (
    select meeting_id, result_rank, count(*) as n
    from public.meeting_results
    where result_rank in ('Winner', 'Medalist')
    group by meeting_id, result_rank
    having count(*) > 1
  ) d
  join public.meetings m on m.id = d.meeting_id;

  if v_dups is not null then
    raise exception 'Winner·Medalist 중복 기록이 있어 제약을 추가하지 않습니다 — %', v_dups
      using hint = '월간 화면에서 한 명만 남겨 저장한 뒤 이 마이그레이션을 다시 적용하세요.';
  end if;
end;
$$;

alter table public.meeting_results
  add constraint meeting_results_single_award
  exclude using btree (meeting_id with =, result_rank with =)
  where (result_rank in ('Winner', 'Medalist'))
  deferrable initially deferred;

comment on constraint meeting_results_single_award on public.meeting_results is
  'Winner·Medalist 는 모임마다 한 명. 트랜잭션 끝에서 검사(한 문장 저장 중 A→B 이동 허용). 2027-01-02 결정.';
