// Runs the browser suites side by side, each with its own browser and output folder.
import { spawn } from 'node:child_process';
const jobs = [['business.mjs', 'flow'], ['business.mjs', 'pages'], ['pdf-tools.mjs', '1/3'], ['pdf-tools.mjs', '2/3'], ['pdf-tools.mjs', '3/3'], ['motion.mjs']];
const codes = await Promise.all(jobs.map((j) => new Promise((ok) => { let out = ''; const c = spawn(process.execPath, [`tests/e2e/${j[0]}`, ...j.slice(1)]); const t = setTimeout(() => { out += 'TIMED OUT\n'; c.kill(); }, 150000); c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; }); c.on('close', (code) => { clearTimeout(t); console.log(`--- ${j.join(' ')}\n${out}`); ok(code); }); })));
process.exit(codes.some(Boolean) ? 1 : 0);
