/**
 * git のタグと履歴からバージョンとリリースノートを組み立てる。
 * ワークフローの採番・GitHub Release の本文・画面に出す更新履歴が、すべてここを通る。
 *
 *   node --experimental-strip-types scripts/release.ts next-version
 *   node --experimental-strip-types scripts/release.ts notes 0.2.0
 *
 * vite.config.ts からも関数として読み、ビルド時に __APP_VERSION__ / __RELEASES__ へ埋め込む。
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** リリースノートに載せる変更の種別 */
export type ChangeKind = 'feat' | 'fix' | 'perf';

export interface Change {
  kind: ChangeKind;
  text: string;
}

export interface Release {
  /** 先頭の v を除いたもの */
  version: string;
  /** YYYY-MM-DD */
  date: string;
  changes: Change[];
}

/** 表示順。KIND_LABEL のキーがそのままノートに載せる種別の一覧になる */
export const KIND_LABEL: Record<ChangeKind, string> = {
  feat: '新機能',
  fix: '修正',
  perf: '改善',
};
const KINDS = Object.keys(KIND_LABEL) as ChangeKind[];

/** git が無い環境（zip 展開など）でもビルドは通す */
const FALLBACK_VERSION = '0.0.0-dev';

const SUBJECT = /^([a-z]+)(?:\(([^)]*)\))?(!)?:\s*(.+)$/;
/** squash merge が件名末尾に付ける PR 番号 */
const PR_SUFFIX = /\s*\(#\d+\)\s*$/;

interface Commit {
  subject: string;
  body: string;
}

function git(args: string[]): string | null {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

/** 新しい順のタグ一覧 */
function tags(): string[] {
  const out = git(['tag', '--list', 'v*', '--sort=-v:refname']);
  return out ? out.split('\n').filter(Boolean) : [];
}

function commits(range: string): Commit[] {
  const out = git(['log', '--no-merges', '--format=%s%x1f%b%x1e', range]);
  if (!out) return [];
  return out
    .split('\x1e')
    .map((rec) => rec.trim())
    .filter(Boolean)
    .map((rec) => {
      const [subject = '', body = ''] = rec.split('\x1f');
      return { subject: subject.trim(), body: body.trim() };
    });
}

function commitDate(ref: string): string {
  return git(['log', '-1', '--format=%cs', ref])?.trim() || '';
}

export function parseVersion(v: string): [number, number, number] {
  const [major = 0, minor = 0, patch = 0] = v.replace(/^v/, '').split('.').map(Number);
  return [major, minor, patch];
}

/** conventional commits の件名を解釈する。形式に合わないものは null */
export function classify(c: Commit): { type: string; breaking: boolean; text: string } | null {
  const m = SUBJECT.exec(c.subject);
  if (!m) return null;
  const [, type, , bang, rest] = m;
  return {
    type,
    breaking: bang === '!' || /^BREAKING[ -]CHANGE:/m.test(c.body),
    text: rest.replace(PR_SUFFIX, '').trim(),
  };
}

/**
 * 次のバージョン。リリースに値する変更が1件も無ければ null。
 * BREAKING CHANGE → major / feat → minor / fix・perf → patch。
 * docs・chore・refactor・ci・test だけの変更ではリリースしない。
 */
export function nextVersion(previous: string, list: Commit[]): string | null {
  let major = false;
  let minor = false;
  let patch = false;
  for (const c of list) {
    const k = classify(c);
    if (!k) continue;
    if (k.breaking) major = true;
    else if (k.type === 'feat') minor = true;
    else if (k.type === 'fix' || k.type === 'perf') patch = true;
  }
  const [a, b, p] = parseVersion(previous);
  if (major) return `${a + 1}.0.0`;
  if (minor) return `${a}.${b + 1}.0`;
  if (patch) return `${a}.${b}.${p + 1}`;
  return null;
}

function changesOf(list: Commit[]): Change[] {
  const out: Change[] = [];
  for (const c of list) {
    const k = classify(c);
    if (!k) continue;
    if (!KINDS.includes(k.type as ChangeKind)) continue;
    out.push({ kind: k.type as ChangeKind, text: k.text });
  }
  return out;
}

/**
 * 新しい順のリリース一覧。
 * pending を渡すと、最新タグ以降の未リリース分をその番号で先頭に足す
 * （CI では採番済みの番号を渡し、タグを作る前にノートを確定させる）。
 */
export function collectReleases(pending = process.env.APP_VERSION || undefined): Release[] {
  const list: Release[] = [];
  const tagList = tags();

  if (pending) {
    const range = tagList[0] ? `${tagList[0]}..HEAD` : 'HEAD';
    const changes = changesOf(commits(range));
    if (changes.length > 0)
      list.push({ version: pending.replace(/^v/, ''), date: commitDate('HEAD'), changes });
  }

  tagList.forEach((tag, i) => {
    const previous = tagList[i + 1];
    list.push({
      version: tag.replace(/^v/, ''),
      date: commitDate(tag),
      changes: changesOf(commits(previous ? `${previous}..${tag}` : tag)),
    });
  });

  return list;
}

/** 画面に出す版。env（CI の採番結果）> 最新タグ > フォールバック */
export function appVersion(): string {
  const env = process.env.APP_VERSION;
  if (env) return env.replace(/^v/, '');
  return tags()[0]?.replace(/^v/, '') ?? FALLBACK_VERSION;
}

/** GitHub Release の本文 */
export function notesMarkdown(r: Release): string {
  const blocks: string[] = [];
  for (const kind of KINDS) {
    const items = r.changes.filter((c) => c.kind === kind);
    if (items.length === 0) continue;
    blocks.push([`## ${KIND_LABEL[kind]}`, ...items.map((i) => `- ${i.text}`)].join('\n'));
  }
  return blocks.join('\n\n');
}

// --- CLI -------------------------------------------------------------------
// vite.config.ts から import されたときは実行しない
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, arg] = process.argv.slice(2);

  if (command === 'next-version') {
    const latest = tags()[0];
    const version = nextVersion(latest ?? '0.0.0', commits(latest ? `${latest}..HEAD` : 'HEAD'));
    // 該当が無ければ何も出さない。ワークフローはこの空文字でリリースを飛ばす
    if (version) process.stdout.write(version);
  } else if (command === 'notes') {
    if (!arg) throw new Error('usage: release.ts notes <version>');
    const target = arg.replace(/^v/, '');
    const release = collectReleases(target).find((r) => r.version === target);
    if (!release) throw new Error(`リリース ${target} が見つかりません`);
    process.stdout.write(notesMarkdown(release));
  } else {
    throw new Error(`unknown command: ${command ?? '(none)'}`);
  }
}
