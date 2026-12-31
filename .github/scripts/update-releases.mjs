// 개발 명세서의 작품 자료에서 작품마다 가장 최근 버전을 하나씩 모아 README.md의 RELEASE-LIST 자리에 적는다.
import { readFile, writeFile } from 'node:fs/promises';

const SOURCE = 'https://raw.githubusercontent.com/EunYool10/DevelopmentSpecification/main/data/projects.json';
const MAX = 5;
const START = '<!-- RELEASE-LIST:START -->';
const END = '<!-- RELEASE-LIST:END -->';

const res = await fetch(SOURCE);
if (!res.ok) throw new Error(`${SOURCE}: ${res.status}`);
const { projects } = await res.json();

const found = [];
for (const { name, demoUrl, githubUrl, changelog } of projects) {
  // 버전 번호가 없는 기록은 건너뛴다.
  const [latest] = (changelog ?? [])
    .filter((entry) => entry.version && entry.date)
    .sort((a, b) => b.date.localeCompare(a.date));
  const url = demoUrl || githubUrl;
  if (latest && url) found.push({ title: `${name.ko} ${latest.version}`, url, date: latest.date });
}
if (!found.length) throw new Error('버전 기록을 찾지 못했습니다.');
found.sort((a, b) => b.date.localeCompare(a.date));

const escape = (text) => text.replace(/[\\[\]<>*_`]/g, '\\$&');
const lines = found
  .slice(0, MAX)
  .map(({ title, url, date }) => `- [${escape(title)}](${url}) · ${date.replaceAll('-', '.')}`);

const readme = await readFile('README.md', 'utf8');
const from = readme.indexOf(START);
const to = readme.indexOf(END);
if (from < 0 || to < from) throw new Error('README.md에 RELEASE-LIST 표시가 없습니다.');
const next = `${readme.slice(0, from + START.length)}\n${lines.join('\n')}\n${readme.slice(to)}`;
if (next !== readme) await writeFile('README.md', next);
console.log(lines.join('\n'));
