// 공개 저장소마다 가장 최근 릴리스를 하나씩 모아 README.md의 RELEASE-LIST 자리에 적는다.
import { readFile, writeFile } from 'node:fs/promises';

const OWNER = process.env.GITHUB_REPOSITORY_OWNER || 'EunYool10';
const MAX = 5;
const START = '<!-- RELEASE-LIST:START -->';
const END = '<!-- RELEASE-LIST:END -->';

// 없는 자료(404)는 null, 그 밖의 오류는 던져서 목록이 비워지지 않게 한다.
async function api(path, accept = 'application/vnd.github+json') {
  const headers = { Accept: accept, 'User-Agent': 'profile-readme' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`https://api.github.com/${path}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return accept.includes('raw') ? res.text() : res.json();
}

// 릴리스 이름이 "2.3.0"처럼 번호뿐이면 그 저장소 README의 제목을 앞에 붙인다.
async function titleOf(repo, release) {
  const name = (release.name || release.tag_name).trim();
  if (!/^v?\d/i.test(name)) return name;
  const readme = await api(`repos/${OWNER}/${repo}/readme`, 'application/vnd.github.raw+json');
  const heading = readme?.match(/^#\s+(.+)$/m)?.[1].trim();
  return `${heading || repo} ${name.replace(/^v/i, '')}`;
}

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', dateStyle: 'short' });
const escape = (text) => text.replace(/[\\[\]<>*_`]/g, '\\$&');

const repos = (await api(`users/${OWNER}/repos?per_page=100&type=owner`)).filter((r) => !r.fork);
const found = [];
for (const { name } of repos) {
  const release = await api(`repos/${OWNER}/${name}/releases/latest`);
  if (release) found.push({ name, release });
}
// created_at은 릴리스가 가리키는 커밋의 날짜라서, 나중에 만든 릴리스도 그 버전이 나온 날로 정렬된다.
found.sort((a, b) => b.release.created_at.localeCompare(a.release.created_at));

const lines = [];
for (const { name, release } of found.slice(0, MAX)) {
  const date = day.format(new Date(release.created_at)).replaceAll('-', '.');
  lines.push(`- [${escape(await titleOf(name, release))}](${release.html_url}) · ${date}`);
}

const readme = await readFile('README.md', 'utf8');
const from = readme.indexOf(START);
const to = readme.indexOf(END);
if (from < 0 || to < from) throw new Error('README.md에 RELEASE-LIST 표시가 없습니다.');
const next = `${readme.slice(0, from + START.length)}\n${lines.join('\n')}\n${readme.slice(to)}`;
if (next !== readme) await writeFile('README.md', next);
console.log(lines.join('\n'));
