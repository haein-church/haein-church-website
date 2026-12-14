import hiddenData from '../data/hidden-records.json';

/**
 * 숨김 글 목록의 기준은 저장소에 커밋된 정적 JSON이다.
 *
 * 예전 구현은 빌드할 때마다 Supabase RPC를 호출하고, 실패하면 빌드를 중단했다.
 * Supabase 무료 플랜은 7일 미사용 시 일시정지되므로, 그 상태에서 배포하면
 * 사이트 전체 배포가 실패하는 구조였다.
 *
 * 이제 Supabase는 "연결되면 더하는" 보조 수단일 뿐이고, 없거나 실패해도 빌드는 계속된다.
 * 목록을 최신으로 유지하려면 scripts/sync-hidden-records.mjs 를 실행해 커밋한다.
 */
const staticHidden = new Set<string>(
  ((hiddenData as { hidden?: string[] }).hidden ?? []).map(key => String(key)),
);

async function remoteHidden(): Promise<Set<string>> {
  const url = import.meta.env.PUBLIC_SUPABASE_URL as string | undefined;
  const anonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !anonKey) return new Set();
  try {
    const response = await fetch(`${url}/rest/v1/rpc/read_church_content`, {
      method: 'POST',
      headers: { apikey: anonKey, 'Content-Type': 'application/json' },
      body: '{}',
    });
    if (!response.ok) return new Set();
    const rows = (await response.json()) as { key: string; hidden?: boolean }[];
    return new Set(rows.filter(row => row.hidden === true).map(row => row.key));
  } catch {
    return new Set();
  }
}

const remote = await remoteHidden();

export const hiddenKeys: Set<string> = new Set([...staticHidden, ...remote]);
