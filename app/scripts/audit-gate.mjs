// Fails CI on high or critical npm advisories, except the reviewed exceptions
// below. Each exception says why it is accepted and when to remove it.
// Arguments are passed to `npm audit` (for example --omit=dev).
import { execFileSync } from 'node:child_process';

const IGNORED = {
  // zod < 4.6.6. CopilotKit (through 1.91) depends on zod 3, which has no
  // fixed release. Accepted for this demo app (Jordan, 2026-12-03); remove
  // when CopilotKit moves to zod 4.
  'GHSA-mrhx-c7xc-m3w5': 'zod 3 via CopilotKit, no fixed zod 3 release',
};

let raw;
try {
  raw = execFileSync('npm', ['audit', '--json', ...process.argv.slice(2)], { encoding: 'utf8' });
} catch (err) {
  // npm audit exits non-zero when it finds anything; the JSON is still on stdout.
  raw = err.stdout;
}

const report = JSON.parse(raw);
const blocking = [];
for (const [name, vuln] of Object.entries(report.vulnerabilities ?? {})) {
  for (const via of vuln.via) {
    if (typeof via !== 'object') continue;
    if (via.severity !== 'high' && via.severity !== 'critical') continue;
    const id = via.url?.split('/').pop();
    if (IGNORED[id]) {
      console.log(`ignored ${id} (${name}): ${IGNORED[id]}`);
      continue;
    }
    blocking.push(`${via.severity} ${name}: ${via.title} ${via.url}`);
  }
}

if (blocking.length) {
  console.error('High or critical advisories:');
  for (const line of blocking) console.error(`  ${line}`);
  process.exit(1);
}
console.log('No unreviewed high or critical advisories.');
