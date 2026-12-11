import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const scripts = [
  'scripts/validate-calibre.ts',
  'scripts/validate-fourchette.ts',
  'scripts/validate-meridien.ts',
  'scripts/validate-timeliner.ts',
];

const tsxCli = resolve(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs');

for (const script of scripts) {
  console.log(`\n▶ Validation : ${script}`);
  execFileSync(process.execPath, [tsxCli, script], {
    stdio: 'inherit',
  });
}

console.log('\n✅ Les 4 datasets de La pause quotidienne sont valides !\n');
