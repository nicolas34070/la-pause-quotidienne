import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const scripts = [
  'scripts/validate-calibre.ts',
  'scripts/validate-fourchette.ts',
  'scripts/validate-meridien.ts',
  'scripts/validate-timeliner.ts',
];

const tsxBin = resolve(
  process.cwd(),
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'tsx.cmd' : 'tsx',
);

for (const script of scripts) {
  console.log(`\n▶ Validation : ${script}`);
  execFileSync(tsxBin, [script], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

console.log('\n✅ Les 4 datasets de La pause quotidienne sont valides !\n');
