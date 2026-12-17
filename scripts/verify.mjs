#!/usr/bin/env node
import { execSync, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const repoRoot = process.env.REPO_ROOT || process.cwd();
const cfg = JSON.parse(fs.readFileSync(path.resolve('pipeline.config.json'), 'utf8'));
const args = process.argv.slice(2);
const mode = args[0]; // "red" | "task" | "candidate"

const getArg = (flag) => {
  const i = args.indexOf(flag);
  return i !== -1 ? args[i + 1] : null;
};

// Wire shared Python .venv from root repo so worktrees don't reinstall packages
const env = {
  ...process.env,
  NODE_ENV: 'test',
  CI: 'true',
  DB_PATH: ':memory:',
  PORT: '0',
  PYTHONDONTWRITEBYTECODE: '1'
};

if (cfg.stack === 'python') {
  const venvDir = path.join(repoRoot, '.venv');
  const binDir = fs.existsSync(path.join(venvDir, 'Scripts'))
    ? path.join(venvDir, 'Scripts')
    : path.join(venvDir, 'bin');
  if (fs.existsSync(binDir)) {
    env.VIRTUAL_ENV = venvDir;
    env.PATH = `${binDir}${path.delimiter}${env.PATH || ''}`;
  }
}

function run(cmd, { allowFail = false } = {}) {
  if (!cmd || !cmd.trim()) return { ok: true, output: '' };
  try {
    const out = execSync(cmd, { env, encoding: 'utf8', stdio: 'pipe' });
    return { ok: true, output: out };
  } catch (err) {
    const out = `${err.stdout || ''}\n${err.stderr || ''}`.trim();
    if (allowFail) return { ok: false, output: out };
    console.error(`\n[VERIFY FAIL] Command failed: ${cmd}\n${out}`);
    process.exit(1);
  }
}

function getTouchedFiles(baseRef) {
  const tracked = execFileSync('git', ['diff','--no-renames','--name-only',baseRef,'--'], { encoding: 'utf8' })
    .split(/\r?\n/).filter(Boolean);
  const untracked = execSync('git ls-files --others --exclude-standard', { encoding: 'utf8' })
    .split(/\r?\n/).filter(Boolean);
  return [...new Set([...tracked, ...untracked])]
    .map((f) => f.replace(/\\/g, '/'))
    .filter((f) => !f.includes('__pycache__/') && !f.endsWith('.pyc'));
}

function assertProtectedUntouched(baseRef) {
  const touched = getTouchedFiles(baseRef);
  for (const file of touched) {
    if (cfg.protectedPaths.some((p) => file === p || file.startsWith(p))) {
      console.error(`\n[VERIFY FAIL] Protected file modified: ${file}`);
      process.exit(1);
    }
  }
  return touched;
}

function assertNonZeroTests(output) {
  if (cfg.stack === 'node') {
    const count = name => Number(output.match(new RegExp('^# '+name+' (\\d+)','m'))?.[1])
    const tests=count('tests'), pass=count('pass'), fail=count('fail')
    if (!(tests>0 && tests===pass+fail) || (mode!=='red' && fail!==0)) {
      throw Error('Missing or incomplete TAP results. Expected executed tests with no skips.')
    }
    if(mode==='red' && (!fail || (output.match(/code: ['"]ERR_ASSERTION['"]/g)||[]).length!==fail)) {
      throw Error('Red requires behavioral assertion failures. Inspect npm test for infrastructure errors.')
    }
    console.log(`[VERIFY] ${tests} tests, ${pass} passed, ${fail} failed`)
  }
  if (new RegExp(cfg.zeroTestsPattern, 'i').test(output)) {
    console.error('\n[VERIFY FAIL] Test suite executed 0 tests (blocked false pass).');
    process.exit(1);
  }
}

if (mode === 'red') {
  console.log('[VERIFY] Checking Red-Before-Green...');
  const res = run(cfg.commands.testAll, { allowFail: true });
  if (!res.ok) console.log(res.output);
  assertNonZeroTests(res.output);
  if (res.ok) {
    console.error('\n[VERIFY FAIL] Tests passed before implementation exists.');
    process.exit(1);
  }
  console.log('[VERIFY OK] Red-Before-Green confirmed.');
  process.exit(0);
}

if (mode === 'task') {
  const base = getArg('--base') || 'HEAD';
  const allowed = (getArg('--allow') || '').split(',').map((s) => s.trim().replace(/\\/g, '/')).filter(Boolean);
  const testCmd = getArg('--test-cmd') || cfg.commands.testAll;

  const touched = assertProtectedUntouched(base);
  for (const file of touched) {
    if (allowed.length > 0 && !allowed.includes(file)) {
      console.error(`\n[VERIFY FAIL] Out-of-scope file modified: ${file} (allowed: ${allowed.join(', ')})`);
      process.exit(1);
    }
  }

  run(cfg.commands.lint);
  run(cfg.commands.typecheck);
  const testRes = run(testCmd);
  assertNonZeroTests(testRes.output);
  console.log('[VERIFY OK] Scoped task passed.');
  process.exit(0);
}

if (mode === 'candidate') {
  const base = getArg('--base');
  if (base) assertProtectedUntouched(base);

  run(cfg.commands.lint);
  run(cfg.commands.typecheck);
  const testRes = run(cfg.commands.testAll);
  assertNonZeroTests(testRes.output);
  if (cfg.reservedEvalsCmd) {
    console.log('[VERIFY] Running external reserved evaluation suite...');
    const evalRes = run(cfg.reservedEvalsCmd);
    if(new RegExp(cfg.zeroTestsPattern,'i').test(evalRes.output)) throw Error('No evaluations executed')
  }
  console.log('[VERIFY OK] Candidate passed full integration verification.');
  process.exit(0);
}

console.error('Usage: node scripts/verify.mjs <red|task|candidate> [--base REF --allow f1,f2 --test-cmd CMD]');
process.exit(1);
