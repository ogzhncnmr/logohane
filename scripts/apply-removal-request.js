import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { appendFile } from 'node:fs/promises';

const body = process.env.ISSUE_BODY ?? '';

function field(name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = body.match(new RegExp(`^### ${escaped}\\s*\\r?\\n([\\s\\S]*?)(?=\\r?\\n### |$)`, 'im'));
  return match?.[1]?.trim() ?? '';
}

const slug = field('Logo (slug or company name) / Logo (slug veya şirket adı)');
const action = field('Request / Talep');
if (!/^Remove \/ Kaldır$/i.test(action)) {
  console.log('Not a removal request; no files changed.');
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'remove=false\n');
  process.exit(0);
}
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error(`Invalid logo slug: ${slug}`);

const root = process.cwd();
const logoDir = path.join(root, 'logos', slug);
if (!logoDir.startsWith(path.join(root, 'logos') + path.sep)) throw new Error('Unsafe logo path.');
try {
  await readFile(path.join(logoDir, 'meta.json'));
} catch {
  throw new Error(`No logo found for slug "${slug}"; leaving the issue open for manual review.`);
}

const removedPath = path.join(root, 'removed.json');
const removed = JSON.parse(await readFile(removedPath, 'utf8'));
if (!Array.isArray(removed) || !removed.every((item) => typeof item === 'string')) {
  throw new Error('removed.json must be an array of slugs.');
}
if (!removed.includes(slug)) {
  removed.push(slug);
  removed.sort((a, b) => a.localeCompare(b));
  await writeFile(removedPath, `${JSON.stringify(removed, null, 2)}\n`);
}
await rm(logoDir, { recursive: true, force: true });
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, 'remove=true\n');
console.log(`Removed logos/${slug} and recorded it in removed.json.`);
