// 공개 페이지에서 관리자가 저장한 최신 내용을 읽어 화면에 반영한다.
// 저장된 본문은 텍스트로만 넣고, 원본의 사진·영상 요소는 그대로 유지한다.
import { membershipClient } from './membership';
import { resolveMediaUrl } from './online-cms';

export type LiveFile = { name: string; url: string; mime?: string };
export type LiveRecord = {
  title?: string; bodyText?: string; replaceBody?: boolean; hidden?: boolean; addedFiles?: LiveFile[];
};

// 관리자 화면에서 "사진 빼기"를 하면 본문 끝에 남는 표시. 화면에는 보이지 않는다.
const DROP_PATTERN = /<!--haein:drop=(.*?)-->/g;
function droppedImages(text: string) {
  const found: string[] = [];
  String(text ?? '').replace(DROP_PATTERN, (_match, value) => { found.push(String(value)); return ''; });
  return new Set(found);
}
function stripDropped(text: string) {
  return String(text ?? '').replace(/<!--haein:drop=(.*?)-->/g, '');
}

function fileElement(name: string, url: string) {
  // 서명된 주소에는 ?token=... 이 붙으므로 확장자 판단은 물음표 앞부분으로 한다.
  const path = url.split('?')[0];
  const type = /\.mp4$/i.test(name) || /\.mp4$/i.test(path) ? 'video'
    : /\.(jpe?g|png|webp|gif)$/i.test(name) || /\.(jpe?g|png|webp|gif)$/i.test(path) ? 'image' : 'file';
  if (type === 'video') {
    const video = document.createElement('video');
    video.src = url; video.controls = true; video.preload = 'metadata'; video.playsInline = true;
    video.style.maxWidth = '100%'; video.style.display = 'block'; video.style.margin = '1rem auto';
    return video;
  }
  if (type === 'image') {
    // 사진은 자르지 않고 원본 비율 그대로 보여 준다.
    const image = document.createElement('img');
    image.src = url; image.alt = name; image.loading = 'lazy';
    image.style.maxWidth = '100%'; image.style.height = 'auto'; image.style.display = 'block'; image.style.margin = '1rem auto';
    return image;
  }
  const link = document.createElement('a');
  link.href = url; link.textContent = name; link.target = '_blank'; link.rel = 'noopener noreferrer';
  const item = document.createElement('p'); item.append(link);
  return item;
}

// 저장된 자료 하나를 본문에 반영한다. 사진(원본 + 새로 붙인 사진)을 위에, 글을 아래에 둔다.
// 게시글·안내 페이지 모두 이 함수 하나만 쓴다.
export async function applyLiveRecord(record: LiveRecord, titleElement: HTMLElement | null, body: HTMLElement) {
  if (record.hidden) return;
  if (titleElement && record.title) titleElement.textContent = record.title;

  // 관리자가 글에서 뺀 사진은 본문을 다시 만들지 않아도 먼저 지운다.
  const dropped = droppedImages(record.bodyText ?? '');
  if (dropped.size) {
    for (const image of [...body.querySelectorAll('img')]) {
      if (dropped.has(image.getAttribute('src') ?? '')) (image.closest('a') ?? image).remove();
    }
  }

  const added: HTMLElement[] = [];
  for (const file of record.addedFiles ?? []) {
    const url = await resolveMediaUrl(file.url);
    if (url) added.push(fileElement(file.name, url));
  }

  if (record.replaceBody !== false && typeof record.bodyText === 'string') {
    // 원본 사진·영상은 본문이 바뀌어도 그대로 남긴다.
    const originals = [...body.querySelectorAll('img,video,iframe,audio,a[href*="/onmam-assets/"]')].map(node => node.cloneNode(true) as HTMLElement);
    body.replaceChildren();
    // 사진이 위, 글이 아래.
    body.append(...originals, ...added);
    const text = stripDropped(record.bodyText);
    if (text.trim()) {
      for (const line of text.split('\n')) {
        const paragraph = document.createElement('p');
        paragraph.textContent = line || ' ';
        body.append(paragraph);
      }
    }
  } else if (added.length) {
    // 본문을 다시 쓰지 않는 경우(사진만 새로 붙임)에도 사진은 글 위에 둔다.
    body.prepend(...added);
  }
}

export async function applyLiveContent(key: string, titleElement: HTMLElement | null, body: HTMLElement) {
  try {
    const client = await membershipClient();
    if (!client) return;
    const { data, error } = await client.rpc('read_church_content', { requested_keys: [key] });
    if (error || !Array.isArray(data) || !data[0]) return;
    await applyLiveRecord(data[0] as LiveRecord, titleElement, body);
  } catch {
    // 연결이 안 되면 정적 내용을 그대로 보여 준다.
  }
}
