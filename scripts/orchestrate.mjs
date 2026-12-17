#!/usr/bin/env node
import { execSync, execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const repoRoot = process.cwd();
const cfg = JSON.parse(fs.readFileSync(path.resolve('pipeline.config.json'), 'utf8'));
const taskPlan = JSON.parse(fs.readFileSync(path.resolve('.agents/tasks.json'), 'utf8'));
const tasks = taskPlan.tasks;
const runId = Date.now().toString()
const wtRoot = path.join(os.homedir(),'.codex','worktrees',`burst-${runId}`);
const baseBranch = git('rev-parse --abbrev-ref HEAD');
const baseSha = git('rev-parse HEAD');
const verifyScript = path.resolve('scripts/verify.mjs');

function git(cmd, cwd = repoRoot) {
  return execSync(`git ${cmd}`, { cwd, encoding: 'utf8', stdio: 'pipe', maxBuffer:16*1024*1024 }).trim();
}

function bootstrapWorktree(wtDir) {
  if (cfg.stack === 'node') {
    const src = path.join(repoRoot, 'node_modules');
    const dst = path.join(wtDir, 'node_modules');
    if (fs.existsSync(src) && !fs.existsSync(dst)) {
      fs.symlinkSync(src, dst, 'junction');
    }
  }
}

function cleanupWorktree(wtDir, branch) {
  const nm = path.join(wtDir, 'node_modules');
  try {
    if (fs.lstatSync(nm).isSymbolicLink()) fs.unlinkSync(nm);
  } catch {
    try { fs.rmdirSync(nm); } catch {}
  }
  try { git(`worktree remove --force "${wtDir}"`); } catch {}
  try { git(`branch -D ${branch}`); } catch {}
}

function runAgent(cmdTemplate, promptText, cwd) {
  return new Promise((resolve, reject) => {
    const tmpFile = path.join(os.tmpdir(), `agent-${Date.now()}-${Math.random().toString(36).slice(2)}.md`);
    fs.writeFileSync(tmpFile, promptText, 'utf8');
    const cmd = cmdTemplate.replace('{PROMPT_FILE}', `"${tmpFile}"`);
    const child = spawn(cmd, {
      cwd,
      shell: true,
      env: { ...process.env, REPO_ROOT: repoRoot, PYTHONDONTWRITEBYTECODE: '1' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let out = '', err = '';
    child.stdout.on('data', (d) => (out += d.toString()));
    child.stderr.on('data', (d) => (err += d.toString()));
    child.on('close', (code) => {
      fs.rmSync(tmpFile, { force: true });
      resolve({ ok: code === 0, output: `${out}\n${err}`.trim() });
    });
    child.on('error', reject);
  });
}

function extractJson(text) {
  const matches = text.match(/\{[\s\S]*\}/g);
  if (!matches) return null;
  for (let i = matches.length - 1; i >= 0; i--) {
    try { return JSON.parse(matches[i]); } catch {}
  }
  return null;
}

async function runBuilderTask(task) {
  const wtDir = path.join(wtRoot, task.id,path.basename(repoRoot));
  const taskBranch = `wt/${runId}/${task.id.toLowerCase()}`;

  if (!fs.existsSync(wtDir)) {
    fs.mkdirSync(wtRoot, { recursive: true });
    git(`worktree add -b ${taskBranch} "${wtDir}" ${baseSha}`);
    bootstrapWorktree(wtDir);
  }

  const builderRole = fs.readFileSync(path.resolve('.agents/builder.md'), 'utf8');
  let lastError = '';

  for (let attempt = 1; attempt <= cfg.maxRetriesPerIssue; attempt++) {
    const isEscalated = attempt === cfg.maxRetriesPerIssue;
    const modelCmd = isEscalated ? cfg.commands.strongModel : cfg.commands.fastBuilder;
    console.log(`[${task.id}] Attempt ${attempt}/${cfg.maxRetriesPerIssue} (${isEscalated ? 'STRONG MODEL' : 'FAST BUILDER'})`);

    const prompt = [
      builderRole,
      `## Shared Contracts & Non-Goals\n${taskPlan.shared_contracts}`,
      `## Assigned Task (${task.id})`,
      `Objective: ${task.objective}`,
      `Requirements:\n- ${(task.requirements || []).join('\n- ')}`,
      `Allowed Files: ${task.allowed_files.join(', ')}`,
      `Scoped Test Command: ${task.test_cmd}`,
      lastError ? `## Failure Feedback To Fix\n${lastError}` : ''
    ].join('\n\n');

    const agentRes = await runAgent(modelCmd, prompt, wtDir);
    const parsed = extractJson(agentRes.output);

    if (parsed && ['TEST_BUG', 'SPEC_BLOCKED', 'INFRA_BLOCKED'].includes(parsed.status)) {
      throw new Error(`[ESCALATE:${parsed.status}] ${task.id}: ${parsed.evidence}`);
    }

    try {
      if (!agentRes.ok || parsed?.status!=='DONE') throw Error('Builder did not report success')
      const verifyCmd = `node "${verifyScript}" task --base ${baseSha} --allow "${task.allowed_files.join(',')}" --test-cmd "${task.test_cmd}"`;
      execSync(verifyCmd, { cwd: wtDir, env: { ...process.env, REPO_ROOT: repoRoot }, encoding: 'utf8', stdio: 'pipe' });
      git('add -A', wtDir);
      if (git('status --porcelain', wtDir)) {
        git(`commit -m "feat(${task.id}): complete scoped task"`, wtDir);
      }
      console.log(`[${task.id}] Scoped verify PASSED.`);
      return { taskId: task.id, branch: taskBranch, wtDir };
    } catch (err) {
      lastError = `${err.stdout || ''}\n${err.stderr || err.message}`.trim();
      console.log(`[${task.id}] Scoped verify failed on attempt ${attempt}.`);
    }
  }

  throw new Error(`[CIRCUIT_BREAKER] ${task.id} exhausted ${cfg.maxRetriesPerIssue} attempts.\nLast error:\n${lastError.slice(-1000)}`);
}

async function runPool(items, limit, fn) {
  const results = [];
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (queue.length) results.push(await fn(queue.shift()));
  });
  await Promise.all(workers);
  return results;
}

function verifyCandidate(dir,base){
  if(!/^[a-f0-9]{40}$/.test(base)) throw Error('Expected full S2 SHA')
  const sha=git('rev-parse HEAD',dir)
  const clean=()=>!git('status --porcelain',dir) && git('rev-parse HEAD',dir)===sha
  if(!clean()) throw Error('Commit the candidate before verification')
  git('merge-base --is-ancestor '+base+' '+sha,dir)
  const evidence=fs.mkdtempSync(path.join(os.tmpdir(),'burst-'+sha.slice(0,8)+'-'))
  const log=execFileSync(process.execPath,[verifyScript,'candidate','--base',base],{
    cwd:dir,encoding:'utf8',env:{...process.env,REPO_ROOT:repoRoot,BURST_EVIDENCE:evidence}
  })
  if(!clean()) throw Error('Candidate changed during verification')
  const files=fs.readdirSync(evidence)
  for(const file of cfg.requiredEvidence){
    if(!files.includes(file)||!fs.statSync(path.join(evidence,file)).size) throw Error('Missing evidence '+file)
  }
  const report={base,sha,log,files}
  fs.writeFileSync(path.join(evidence,'verification.json'),JSON.stringify(report,null,2))
  console.log(log,'Review evidence:',evidence)
  return {sha,log,evidence}
}

function approve(verdict,sha){
  return verdict?.verdict==='APPROVE' && verdict.commit_sha===sha &&
    Array.isArray(verdict.blocking_issues) && verdict.blocking_issues.length===0
}

async function main() {
  // Local mode uses the same candidate gate with a fresh independent reviewer.
  // Run in the candidate checkout, then promote from the untouched S2 checkout.
  const [mode,arg,reviewFile]=process.argv.slice(2)
  if(mode==='--local') return verifyCandidate(repoRoot,arg)
  if(mode==='--promote'){
    const report=JSON.parse(fs.readFileSync(path.join(arg,'verification.json'),'utf8'))
    const verdict=JSON.parse(fs.readFileSync(reviewFile,'utf8'))
    if(report.base!==baseSha || git('status --porcelain') || !/^[a-f0-9]{40}$/.test(report.sha)
      || !approve(verdict,report.sha) || !report.log.includes('[VERIFY OK] Candidate passed'))
      throw Error('Expected clean S2 checkout and matching verification and approval')
    git('merge --ff-only '+report.sha)
    git('tag S3-verified-'+runId+' '+report.sha)
    return
  }
  if(mode || ['fastBuilder','strongModel','reviewer'].some(k=>!cfg.commands[k] || /fast-tier|strong-tier|diff-family-strong/.test(cfg.commands[k])))
    throw Error('Use --local S2_SHA in the candidate checkout or configure real model commands first.')
  if(git('status --porcelain')) throw Error('Start with a clean S2 checkout')
  console.log(`=== Orchestrator Started on ${baseBranch} (${baseSha.slice(0, 7)}) ===`);

  const completed = await runPool(tasks, cfg.maxConcurrency, (t) => runBuilderTask(t));

  const candidateBranch = `candidate/${Date.now()}`;
  const candidateDir = path.join(wtRoot, 'candidate',path.basename(repoRoot));
  git(`worktree add -b ${candidateBranch} "${candidateDir}" ${baseSha}`);
  bootstrapWorktree(candidateDir);

  for (const item of completed) {
    git(`merge --no-ff ${item.branch} -m "merge: ${item.taskId} into candidate"`, candidateDir);
  }

  let priorReview = null;

  for (let cycle = 1; cycle <= cfg.maxRetriesPerIssue; cycle++) {
    console.log(`\n[GATE A] Running ./verify candidate (cycle ${cycle})...`);
    const {sha:candidateSha,log,evidence}=verifyCandidate(candidateDir,baseSha)
    const diff = git(`diff ${baseSha}..${candidateSha}`, candidateDir);
    const specText = fs.readFileSync(path.resolve('SPEC.md'), 'utf8');
    const reviewerRole = fs.readFileSync(path.resolve('.agents/reviewer.md'), 'utf8');

    const reviewPrompt = [
      reviewerRole,
      log, 'Inspect exported files in '+evidence,
      fs.readFileSync('.agents/acceptance.md','utf8'),
      `Exact commit_sha: ${candidateSha}`,
      `## SPEC.md\n${specText}`,
      priorReview ? `## Your Prior Rejection JSON (Do Not Move Goalposts)\n${JSON.stringify(priorReview, null, 2)}` : '',
      `## Candidate Git Diff\n\`\`\`diff\n${diff}\n\`\`\``
    ].join('\n\n');

    console.log(`[GATE B] Spawning fresh-context Reviewer for commit ${candidateSha.slice(0, 7)}...`);
    const reviewRes = await runAgent(cfg.commands.reviewer, reviewPrompt, candidateDir);
    const verdict = extractJson(reviewRes.output);

    const currentSha = git('rev-parse HEAD', candidateDir);
    if(!reviewRes.ok || !verdict || currentSha!==candidateSha || git('status --porcelain',candidateDir))
      throw Error('Reviewer failed or changed candidate')
    if (approve(verdict,candidateSha)) {
      console.log(`\n[APPROVED] Exact SHA ${candidateSha.slice(0, 7)} passed Gate A + Gate B.`);
      git(`merge --ff-only ${candidateSha}`);
      git(`tag -f S3-verified-${Date.now()} ${candidateSha}`);
      cleanupWorktree(candidateDir, candidateBranch);
      for (const item of completed) cleanupWorktree(item.wtDir, item.branch);
      console.log(`\n=== DONE: Savepoint S3 promoted to ${baseBranch}. Ready for Human Checkpoint 2. ===`);
      process.exit(0);
    }

    priorReview = verdict;
    console.log(`[GATE B REJECTED] Issues:`, JSON.stringify(verdict?.blocking_issues || reviewRes.output, null, 2));
    if (cycle === cfg.maxRetriesPerIssue) {
      console.error(`\n[CIRCUIT_BREAKER] Candidate failed review after ${cfg.maxRetriesPerIssue} cycles. Preserved at ${candidateDir}.`);
      process.exit(1);
    }

    const fixCmd = cycle >= cfg.maxRetriesPerIssue - 1 ? cfg.commands.strongModel : cfg.commands.fastBuilder;
    const fixPrompt = `Fix ONLY these blocking review issues without touching protected paths (tests/, SPEC.md, scripts/):\n${JSON.stringify(verdict?.blocking_issues, null, 2)}`;
    await runAgent(fixCmd, fixPrompt, candidateDir);
    git('add -A', candidateDir);
    if (git('status --porcelain', candidateDir)) {
      git(`commit -m "fix: address reviewer cycle ${cycle}"`, candidateDir);
    }
  }
}

main().catch((err) => {
  console.error(`\n[ORCHESTRATOR HALTED]\n${err.message}`);
  process.exit(1);
});
