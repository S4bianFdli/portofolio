// Pemeriksa: komponen yang dirender di halaman /admin (tanpa PortfolioProvider) tidak boleh memanggil
// usePortfolio() atau useLocalizedData(), karena keduanya melempar error di luar provider
// ("usePortfolio must be used within a PortfolioProvider"). useT() aman (punya fallback).
// Jalankan: node scripts/check-providers.mjs
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const root = process.cwd();
const EXTS = ['', '.ts', '.tsx'];
const resolveImport = (from, spec) => {
  if (!spec.startsWith('.')) return null;
  const base = normalize(join(dirname(from), spec));
  for (const e of EXTS) if (existsSync(base + e) && statSync(base + e).isFile()) return base + e;
  return null;
};
const depsOf = (file) => {
  const src = readFileSync(file, 'utf8');
  const out = new Set();
  for (const m of src.matchAll(/from\s+['"]([^'"]+)['"]|import\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
    const r = resolveImport(file, m[1] || m[2] || m[3]);
    if (r) out.add(r);
  }
  return out;
};
const reach = (entry) => {
  const seen = new Set();
  const stack = [join(root, entry)];
  while (stack.length) {
    const f = stack.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    for (const d of depsOf(f)) stack.push(d);
  }
  return seen;
};

const ENTRY = 'admin.tsx';
const FORBIDDEN = /\b(usePortfolio|useLocalizedData)\s*\(/;
const problems = [];
for (const file of reach(ENTRY)) {
  if (!file.endsWith('.tsx') && !file.endsWith('.ts')) continue;
  if (file.endsWith('PortfolioContext.tsx')) continue;
  const src = readFileSync(file, 'utf8');
  src.split('\n').forEach((line, i) => {
    if (FORBIDDEN.test(line) && !/^\s*(\/\/|\*|\/\*)/.test(line)) problems.push(`${relative(root, file)}:${i + 1}  ${line.trim()}`);
  });
}

if (problems.length) {
  console.error(`GAGAL: komponen yang dirender di ${ENTRY} (tanpa PortfolioProvider) memanggil hook yang butuh provider:\n  ${problems.join('\n  ')}\nGunakan useT() atau jangan pakai konteks portofolio di komponen bersama.`);
  process.exit(1);
}
console.log(`OK: tidak ada pemanggilan usePortfolio/useLocalizedData di pohon komponen ${ENTRY}.`);
