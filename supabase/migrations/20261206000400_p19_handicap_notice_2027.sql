-- P19 · 핸디 안내 문구 갱신: 27년 1월부터 새 기준핸디 (2026.12.5 연말모임 확정, p18 적용)
-- 월별 기록·나의 기록·연간 랭킹 표 아래에 보이는 app_settings.handicap_notice.

update public.app_settings
   set value = '* 27년 1월 부터 새로운 핸디로 적용됨'
 where key = 'handicap_notice';

do $$
begin
  if (select value from public.app_settings where key = 'handicap_notice') is distinct from '* 27년 1월 부터 새로운 핸디로 적용됨' then
    raise exception 'handicap_notice 갱신 실패';
  end if;
end $$;

-- ── rollback ─────────────────────────────────────────────────────────────────
-- update public.app_settings set value = '* 기준 핸디는 2026년 7월 부터 신규 적용' where key = 'handicap_notice';
