// Cloudflare Pages는 파일 하나가 25 MiB를 넘으면 배포를 거부한다.
// public/ 안에서 25 MiB를 넘는 파일을 찾아, 소스에서 참조되지 않는 것만
// media-source/ 로 옮긴다. 참조되는 파일이 남아 있으면 배포 전에 멈춘다.
//
// - 옮기는 것은 삭제가 아니다. media-source/ 에 그대로 보관된다.
// - Pages 빌드 환경에는 큰 파일이 없으므로 이 스크립트는 아무 일도 하지 않는다.
import { readdir, stat, mkdir, rename, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative, basename, dirname, sep } from 'node:path';

const LIMIT = 25 * 1024 * 1024;
const root = process.cwd();
const publicDir = join(root, 'public');
const srcDir = join(root, 'src');
const destDir = join(root, 'media-source');

async function walk(dir) {
  const out = [];
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

async function sourceText() {
  const files = await walk(srcDir);
  const parts = [];
  for (const file of files) {
    if (!/\.(astro|ts|js|mjs|json|md)$/i.test(file)) continue;
    try {
      parts.push(await readFile(file, 'utf8'));
    } catch {
      /* 읽을 수 없는 파일은 건너뛴다 */
    }
  }
  return parts.join('\n');
}

const text = await sourceText();
const oversized = [];

for (const file of await walk(publicDir)) {
  const info = await stat(file);
  if (info.size <= LIMIT) continue;
  const rel = relative(publicDir, file).split(sep).join('/');
  oversized.push({ file, rel, mb: (info.size / 1024 / 1024).toFixed(1), referenced: text.includes(basename(file)) });
}

if (!oversized.length) {
  console.log('25 MiB 초과 파일 없음');
  process.exit(0);
}

const blocking = oversized.filter(item => item.referenced);
const movable = oversized.filter(item => !item.referenced);

for (const item of movable) {
  const target = join(destDir, item.rel);
  if (!existsSync(dirname(target))) await mkdir(dirname(target), { recursive: true });
  await rename(item.file, target);
  console.log(`옮김: public/${item.rel} (${item.mb} MB) -> media-source/${item.rel}`);
}

if (blocking.length) {
  console.error('\n다음 파일은 25 MiB를 넘고 소스에서 참조되고 있어 배포할 수 없습니다.');
  for (const item of blocking) console.error(`  public/${item.rel}  ${item.mb} MB`);
  console.error('R2 버킷으로 옮기고 src/data 의 주소를 바꾼 뒤 다시 배포하십시오.');
  process.exit(1);
}

console.log(`\n${movable.length}개 파일을 media-source/ 로 옮겼습니다. 배포를 계속합니다.`);
