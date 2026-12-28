import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const home = () => join(process.env.BAD_DAY_HOME || join(homedir(), '.bad-day'), 'runs');
export const validId = (id) => /^[a-z0-9]{6,20}$/.test(id);
export const FILES = ['report.html', 'card.png', 'report.json'];

export async function list() {
  const ids = (await readdir(home()).catch(() => [])).filter(validId);
  const runs = await Promise.all(ids.map(async (id) => {
    try {
      const r = JSON.parse(await readFile(join(home(), id, 'report.json'), 'utf8'));
      return { id, url: r.url, score: r.score, when: parseInt(id, 36), scores: Object.fromEntries(r.results.map((x) => [x.id, x.score])) };
    } catch { return null; }
  }));
  return runs.filter(Boolean).sort((a, b) => b.when - a.when);
}
export async function save(files) {
  const id = Date.now().toString(36);
  await mkdir(join(home(), id), { recursive: true });
  for (const name of FILES) await writeFile(join(home(), id, name), files[name]);
  return id;
}
export const read = (id, name) => {
  if (!validId(id) || !FILES.includes(name)) throw new Error('Not found');
  return readFile(join(home(), id, name));
};
export const remove = (id) => {
  if (!validId(id)) throw new Error('Not found');
  return rm(join(home(), id), { recursive: true, force: true });
};
