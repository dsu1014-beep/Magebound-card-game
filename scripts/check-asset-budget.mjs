import { readdir, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const publicDir = resolve(projectRoot, 'public');
const TOTAL_BUDGET_BYTES = 25 * 1024 * 1024;
const SINGLE_ASSET_BUDGET_BYTES = 8 * 1024 * 1024;

const listFiles = async (directory) => {
  const entries = await readdir(directory, { withFileTypes: true });
  return (await Promise.all(entries.map(async (entry) => {
    const path = resolve(directory, entry.name);
    return entry.isDirectory() ? listFiles(path) : [path];
  }))).flat();
};

const files = await listFiles(publicDir);
const sizedFiles = await Promise.all(files.map(async (path) => ({
  path,
  bytes: (await stat(path)).size,
})));
const totalBytes = sizedFiles.reduce((sum, file) => sum + file.bytes, 0);
const oversized = sizedFiles.filter((file) => file.bytes > SINGLE_ASSET_BUDGET_BYTES);

if (totalBytes > TOTAL_BUDGET_BYTES || oversized.length > 0) {
  const details = oversized.map((file) => (
    `${file.path.replace(`${publicDir}\\`, '')}: ${(file.bytes / 1024 / 1024).toFixed(2)} MB`
  ));
  throw new Error([
    `public 素材總量 ${(totalBytes / 1024 / 1024).toFixed(2)} MB，預算上限 25 MB。`,
    ...details.map((detail) => `單一素材超過 8 MB：${detail}`),
  ].join('\n'));
}

console.log(`素材預算通過：${files.length} 個檔案，共 ${(totalBytes / 1024 / 1024).toFixed(2)} MB。`);
