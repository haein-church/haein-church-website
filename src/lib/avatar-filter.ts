import avatarData from '../data/avatar-images.json';

/**
 * 온맘에서 자료를 옮길 때, 작성자 프로필 사진(75×75 아이콘)이 글 사진처럼 함께 수집된 경우가 있다.
 * 화면에서는 글이 사진을 올린 것처럼 보이지만 실제로는 작성자 아이콘이므로 목록·본문에서 뺀다.
 *
 * 목록은 추측이 아니라 실제 파일 크기를 재서 만든다(scripts/scan_avatar_images.py).
 * 원본 파일은 지우지 않는다. 화면에 내보낼 때만 제외하므로 되돌리려면 목록에서 경로를 빼면 된다.
 */
const avatarPaths = new Set(((avatarData as { paths?: string[] }).paths ?? []).map(String));

export const isAvatarImage = (url: string) => avatarPaths.has(url);

export const dropAvatarImages = (html: string) => {
  if (avatarPaths.size === 0) return html;
  return html.replace(/<img\b[^>]*>/gi, tag => {
    const src = /\bsrc=["']([^"']+)["']/i.exec(tag)?.[1];
    return src && avatarPaths.has(src) ? '' : tag;
  });
};
