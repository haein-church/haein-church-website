import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.PUBLIC_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // 새 탭에서 게시판을 열어도 로그인 상태(로그아웃·글쓰기 표시)가 이어진다. 공용 컴퓨터에서는 오른쪽 위 '로그아웃'으로 끝낸다.
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    persistSession: typeof window !== 'undefined',
  },
});
