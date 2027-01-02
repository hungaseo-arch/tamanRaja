import { getYearlyExportRows, getYearlySummaryError } from '@/data';
import { downloadCsv, toCsv, type CsvValue } from '@/lib/csv';
import { useToast } from '@/composables/useToast';

// 화면마다 내보내는 내용이 다르므로 표 모양은 각 함수가 정하고,
// "비어 있으면 알리고 멈춘다 / 받았으면 몇 건인지 알린다"는 공통 처리만 묶는다.
function download(filename: string, headers: string[], body: CsvValue[][], label: string): number {
  const { toast } = useToast();

  if (body.length === 0) {
    toast({
      title: '내려받을 기록 없음',
      description: `${label} 기록 없음`,
      variant: 'destructive',
    });
    return 0;
  }

  downloadCsv(filename, toCsv(headers, body));
  toast({
    title: 'CSV 다운로드 완료',
    description: `${label} ${body.length}건 내려받기 완료`,
  });
  return body.length;
}

// 파일 이름에 회원명이 들어간다. OS가 경로로 해석할 수 있는 문자는 빼둔다.
function safeName(name: string): string {
  return name.replace(/[\\/:*?"<>|]/g, '');
}

const YEARLY_HEADERS = [
  '연월', '경기일', '골프장', '회원', '참석',
  '기준핸디', '당월핸디', '차월핸디', '스코어', 'NET',
  '월간순위', '결과그룹', '결과', '연간NET평균', '연간평균스코어', '연간순위',
];

const RANKING_HEADERS = [
  '순위', '회원', '참석', '기준핸디', '평균NET', '평균스코어',
  'Winner', 'Medalist', 'Host', '비고',
];

const PROFILE_HEADERS = [
  '연월', '골프장', '기준핸디', '당월핸디', '차월핸디',
  '스코어', 'NET', '결과그룹', '결과',
];

/** 연간 랭킹 화면에서 내보낼 한 줄. 화면에 보이는 순서·순위를 그대로 넘긴다. */
export interface RankingExportRow {
  /** 기준 참석을 못 채워 순위가 없는 회원은 null */
  rank: number | null;
  member_name: string;
  attended_count: number;
  std_hc: number | null;
  avg_net_score: number;
  avg_score: number | null;
  winner_count: number;
  medalist_count: number;
  host_count: number;
}

/** 나의 기록 화면에서 내보낼 한 줄. */
export interface ProfileExportRow {
  year_month: string;
  course_name: string | null;
  std_hc: number | null;
  app_hc: number | null;
  next_hc: number | null;
  attended: boolean;
  score: number | null;
  net_score: number | null;
  result_group: string | null;
  result_rank: string | null;
}

export function useRecordExport() {
  /**
   * 선택된 월이 속한 연도의 전체 경기 기록. 내보낸 행 수를 반환.
   * 연간 평균·순위를 서버(yearly_ranking RPC)에서 받아 오므로 비동기다.
   */
  async function exportYearlyRecords(yearMonth: string): Promise<number> {
    const year = yearMonth.substring(0, 4);
    const rows = await getYearlyExportRows(year);
    // 연간 랭킹(서버 집계)을 못 받으면 연간 평균·순위 열이 모두 빈 칸이 된다.
    // 빈 순위를 "순위 없음"으로 읽고 공유하지 않게, 연간 랭킹 화면 CSV 와 같은 규칙으로 멈춘다.
    if (getYearlySummaryError(year)) {
      const { toast } = useToast();
      toast({
        title: '연간 랭킹 불러오기 실패 · CSV 불가',
        description: '연간 평균·순위를 받지 못함 · 잠시 뒤 다시 시도',
        variant: 'destructive',
      });
      return 0;
    }
    const body: CsvValue[][] = rows.map((r) => [
      r.year_month,
      r.meeting_date,
      r.course_name,
      r.member_name,
      r.attended ? 'Y' : 'N',
      r.std_hc,
      r.app_hc,
      r.next_hc,
      r.score,
      r.net_score,
      r.monthly_rank,
      r.result_group,
      r.result_rank,
      // 소수점 둘째 자리까지 — 랭킹 화면 표기와 동일
      r.yearly_avg_net === null ? null : Number(r.yearly_avg_net.toFixed(2)),
      // 랭킹 화면 평균 스코어 표기와 같은 소수점 한 자리
      r.yearly_avg_score === null ? null : Number(r.yearly_avg_score.toFixed(1)),
      r.yearly_rank,
    ]);

    return download(`따만라자_기록_${year}.csv`, YEARLY_HEADERS, body, `${year}년 전체`);
  }

  /**
   * 연간 랭킹표. 정렬·최소 참석 기준을 반영한 화면 그대로를 넘겨받아 내보낸다.
   * (여기서 다시 집계하면 화면과 파일이 어긋날 수 있다)
   * @param minRounds 순위를 매기는 최소 참석 수. null 이면 그해는 순위 미산정
   *   (조회 창 최근 2년 밖이라 치른 경기 수를 셀 수 없는 해)이라 모든 줄에 그 사유를 적는다.
   * @param basisNote 기본(평균 스코어)이 아닌 기준으로 매긴 순위일 때 그 기준 이름(예: '평균 Net').
   *   화면 순위 그대로 내보내므로, 파일만 돌려 봐도 공식 순위로 읽히지 않게 순위 줄 비고와
   *   파일 이름에 기준을 남긴다. 열 순서는 엑셀에서 쓰기 좋게 늘 같다.
   */
  function exportYearlyRanking(
    year: string,
    rows: RankingExportRow[],
    minRounds: number | null,
    basisNote: string | null = null,
  ): number {
    const body: CsvValue[][] = rows.map((r) => [
      r.rank,
      r.member_name,
      r.attended_count,
      r.std_hc,
      // 평균 Net 을 못 받은 회원은 NaN 이므로 CSV 에는 빈 칸으로 낸다.
      Number.isFinite(r.avg_net_score) ? Number(r.avg_net_score.toFixed(2)) : null,
      r.avg_score === null ? null : Number(r.avg_score.toFixed(1)),
      r.winner_count,
      r.medalist_count,
      r.host_count,
      // 순위가 비어 있는 이유를 파일만 봐도 알 수 있게 남긴다
      minRounds === null
        ? '최근 2년 밖 연도 · 순위 미산정'
        : r.rank === null
          ? `50% 미만 참석(${minRounds}회 미만)`
          : basisNote
            ? `${basisNote} 기준 순위`
            : '',
    ]);

    const suffix = basisNote && minRounds !== null ? `_${safeName(basisNote.replace(/\s+/g, ''))}기준` : '';
    return download(`따만라자_연간랭킹_${year}${suffix}.csv`, RANKING_HEADERS, body, `${year}년 랭킹`);
  }

  /** 로그인한 본인의 월별 기록 (한 해치). */
  function exportMyRecords(memberName: string, year: string, rows: ProfileExportRow[]): number {
    const body: CsvValue[][] = rows.map((r) => [
      r.year_month,
      r.course_name,
      r.std_hc,
      r.app_hc,
      r.next_hc,
      r.attended ? r.score : null,
      r.attended ? r.net_score : null,
      r.result_group,
      r.result_rank,
    ]);

    return download(
      `따만라자_${safeName(memberName)}_기록_${year}.csv`,
      PROFILE_HEADERS,
      body,
      `${memberName} 님의`
    );
  }

  return { exportYearlyRecords, exportYearlyRanking, exportMyRecords };
}
