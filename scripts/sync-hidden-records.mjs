// Supabase의 숨김 글 목록을 src/data/hidden-records.json 으로 내려받는다.
// 빌드가 Supabase에 의존하지 않도록, 목록은 이 스크립트로 갱신해 커밋한다.
//
// 사용:
//   PUBLIC_SUPABASE_URL=https://xxxx.supabase.co \
//   PUBLIC_SUPABASE_ANON_KEY=eyJ... \
//   node scripts/sync-hidden-records.mjs
import { writeFile } from 'node:fs/promises';

const url = process.env.PUBLIC_SUPABASE_URL;
const key = process.env.PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) {
  console.error('PUBLIC_SUPABASE_URL 과 PUBLIC_SUPABASE_ANON_KEY 환경변수가 필요합니다.');
  process.exit(1);
}

const response = await fetch(`${url}/rest/v1/rpc/read_church_content`, {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: '{}',
});
if (!response.ok) {
  console.error(`숨김 목록을 가져오지 못했습니다. (${response.status})`);
  process.exit(1);
}

const rows = await response.json();
const hidden = rows.filter((row) => row.hidden === true).map((row) => row.key).sort();
const target = new URL('../src/data/hidden-records.json', import.meta.url);
await writeFile(target, `${JSON.stringify({ hidden }, null, 2)}\n`, 'utf8');
console.log(`숨김 글 ${hidden.length}건을 src/data/hidden-records.json 에 기록했습니다.`);
