export const meta = {
  name: 'dental-feature',
  description: 'Plan, fan-out build by owner agents, fan-in integrate, fan-out review, verify, fix, final verify',
  whenToUse: 'Building a feature that spans schema, API, auth, payments or UI in the Dental Clinic app. args: { feature: string, e2e?: boolean, maxFixRounds?: number }',
  phases: [
    { title: 'Plan', detail: 'dental-architect writes spec and parallel workstreams' },
    { title: 'Build', detail: 'owner agents fan out in dependency waves' },
    { title: 'Integrate', detail: 'integrator fans in: typecheck, lint, test, build' },
    { title: 'Review', detail: 'code, security and perf/a11y reviewers fan out' },
    { title: 'Verify', detail: 'one skeptic per high/critical finding' },
    { title: 'Fix', detail: 'owners fix confirmed findings in parallel' },
    { title: 'Final', detail: 'integrator re-verifies, optional browser e2e' },
  ],
}

const BUILDERS = ['db-engineer', 'api-engineer', 'auth-engineer', 'payments-engineer', 'ui-engineer', 'dashboard-engineer', 'test-engineer']
const REVIEWERS = ['code-reviewer', 'security-auditor', 'perf-a11y-auditor']

const feature = typeof args === 'string' ? args : args && args.feature
if (!feature) throw new Error('Pass args: { feature: "<what to build>" }')
const runE2E = !!(args && args.e2e)
const maxFixRounds = (args && args.maxFixRounds) || 2

const PLAN_SCHEMA = {
  type: 'object',
  properties: {
    specPath: { type: 'string' },
    planPath: { type: 'string' },
    workstreams: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          owner: { type: 'string', enum: BUILDERS },
          title: { type: 'string' },
          files: { type: 'array', items: { type: 'string' } },
          instructions: { type: 'string' },
          dependsOn: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'owner', 'title', 'files', 'instructions', 'dependsOn'],
      },
    },
  },
  required: ['specPath', 'planPath', 'workstreams'],
}

const REPORT_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'blocked'] },
    summary: { type: 'string' },
    filesChanged: { type: 'array', items: { type: 'string' } },
    contracts: { type: 'string', description: 'Names/shapes other workstreams must use: models, fields, routes, exports' },
    blockers: { type: 'array', items: { type: 'string' } },
  },
  required: ['status', 'summary', 'filesChanged', 'contracts', 'blockers'],
}

const INTEGRATE_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['green', 'red'] },
    checks: { type: 'string', description: 'Each command run and its result' },
    glueEdits: { type: 'array', items: { type: 'string' } },
    issues: {
      type: 'array',
      items: {
        type: 'object',
        properties: { owner: { type: 'string', enum: BUILDERS }, task: { type: 'string' } },
        required: ['owner', 'task'],
      },
    },
  },
  required: ['status', 'checks', 'glueEdits', 'issues'],
}

const FINDINGS_SCHEMA = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
          file: { type: 'string' },
          line: { type: 'number' },
          title: { type: 'string' },
          scenario: { type: 'string' },
          fix: { type: 'string' },
          owner: { type: 'string', enum: BUILDERS },
        },
        required: ['severity', 'file', 'title', 'scenario', 'fix', 'owner'],
      },
    },
  },
  required: ['findings'],
}

const VERDICT_SCHEMA = {
  type: 'object',
  properties: { real: { type: 'boolean' }, reason: { type: 'string' } },
  required: ['real', 'reason'],
}

// Group workstreams into waves: a workstream runs once all its deps ran, and
// never alongside another workstream that touches the same file.
function toWaves(workstreams) {
  const done = new Set()
  const pending = [...workstreams]
  const ids = new Set(workstreams.map(w => w.id))
  const result = []
  while (pending.length) {
    const wave = []
    const claimed = new Set()
    for (const w of [...pending]) {
      const depsMet = w.dependsOn.filter(d => ids.has(d)).every(d => done.has(d))
      const clash = w.files.some(f => claimed.has(f))
      if (depsMet && !clash) {
        wave.push(w)
        w.files.forEach(f => claimed.add(f))
        pending.splice(pending.indexOf(w), 1)
      }
    }
    if (!wave.length) throw new Error(`Dependency cycle among: ${pending.map(w => w.id).join(', ')}`)
    wave.forEach(w => done.add(w.id))
    result.push(wave)
  }
  return result
}

function groupByOwner(tasks) {
  const byOwner = {}
  for (const t of tasks) (byOwner[t.owner] = byOwner[t.owner] || []).push(t)
  return Object.entries(byOwner)
}

// Fan out fixes: one agent per owner, all owners concurrently (ownership keeps files disjoint).
async function fixByOwner(tasks, phaseName, round) {
  return parallel(groupByOwner(tasks).map(([owner, items]) => () =>
    agent(
      `Feature: ${feature}\nSpec: ${plan.specPath}\nPlan: ${plan.planPath}\n\n` +
      `Fix these issues in files you own. Write or update a test that would have caught each one, then make it pass.\n\n` +
      items.map((t, i) => `${i + 1}. ${t.task}`).join('\n'),
      { agentType: owner, label: `fix:${owner}:r${round}`, phase: phaseName, schema: REPORT_SCHEMA },
    )))
}

async function integrate(phaseName, label, context) {
  return agent(
    `Feature: ${feature}\nSpec: ${plan.specPath}\nPlan: ${plan.planPath}\n\nWorkstream reports:\n${context}\n\n` +
    `Integrate and run the full check sequence. Report status, checks, glue edits and remaining issues per owner.`,
    { agentType: 'integrator', label, phase: phaseName, schema: INTEGRATE_SCHEMA },
  )
}

// ---------------------------------------------------------------- Plan
phase('Plan')
const plan = await agent(
  `Plan this feature for the Narayani Dental Clinic app:\n\n${feature}\n\n` +
  `Write the spec and plan files, then return the workstreams. Only use these owners: ${BUILDERS.join(', ')}. ` +
  `Maximise parallelism: dependsOn only where a workstream consumes another's output. List every file each workstream may touch.`,
  { agentType: 'dental-architect', label: 'architect', schema: PLAN_SCHEMA },
)
if (!plan || !plan.workstreams.length) throw new Error('Architect returned no plan')
const waves = toWaves(plan.workstreams)
log(`Plan: ${plan.workstreams.length} workstreams in ${waves.length} wave(s) → ${plan.planPath}`)

// ---------------------------------------------------------------- Build (fan-out)
phase('Build')
const reports = {}
for (let i = 0; i < waves.length; i++) {
  const wave = waves[i]
  log(`Wave ${i + 1}/${waves.length}: ${wave.map(w => `${w.owner}:${w.id}`).join(', ')}`)
  const results = await parallel(wave.map(w => () => {
    const upstream = w.dependsOn
      .filter(d => reports[d])
      .map(d => `- ${d}: ${reports[d].summary}\n  Contracts: ${reports[d].contracts}`)
      .join('\n')
    return agent(
      `Feature: ${feature}\nSpec: ${plan.specPath}\nPlan: ${plan.planPath}\n\n` +
      `Your workstream "${w.id}": ${w.title}\n${w.instructions}\n\n` +
      `Files you may touch: ${w.files.join(', ')}\n` +
      (upstream ? `\nUpstream workstreams finished; use their contracts exactly:\n${upstream}\n` : '') +
      `\nOther agents are editing other files concurrently. Do not touch files outside your list. ` +
      `Work test-first and run your tests before reporting.`,
      { agentType: w.owner, label: `${w.owner}:${w.id}`, phase: 'Build', schema: REPORT_SCHEMA },
    )
  }))
  wave.forEach((w, j) => {
    reports[w.id] = results[j] || { status: 'blocked', summary: 'agent failed', filesChanged: [], contracts: '', blockers: ['agent died'] }
  })
}
const blocked = Object.entries(reports).filter(([, r]) => r.status === 'blocked')
if (blocked.length) log(`Blocked workstreams: ${blocked.map(([id]) => id).join(', ')}`)

const reportText = () => Object.entries(reports)
  .map(([id, r]) => `- ${id} [${r.status}]: ${r.summary}\n  Files: ${r.filesChanged.join(', ')}\n  Contracts: ${r.contracts}` +
    (r.blockers.length ? `\n  Blockers: ${r.blockers.join('; ')}` : ''))
  .join('\n')

// ---------------------------------------------------------------- Integrate (fan-in)
phase('Integrate')
let integration = await integrate('Integrate', 'integrator', reportText())
for (let round = 1; integration && integration.status === 'red' && integration.issues.length && round <= maxFixRounds; round++) {
  log(`Integration red, fix round ${round}: ${integration.issues.length} issue(s)`)
  await fixByOwner(integration.issues, 'Integrate', round)
  integration = await integrate('Integrate', `integrator:r${round}`, reportText())
}
if (!integration || integration.status !== 'green') {
  log('Integration still red, skipping review. Fix the remaining issues and resume.')
  return { plan, reports, integration, stoppedAt: 'Integrate' }
}

// ---------------------------------------------------------------- Review (fan-out) → Verify
const changedFiles = [...new Set(Object.values(reports).flatMap(r => r.filesChanged))]
const advisory = []
const reviewed = await pipeline(
  REVIEWERS,
  reviewer => agent(
    `Review the "${feature}" feature.\nSpec: ${plan.specPath}\nPlan: ${plan.planPath}\n` +
    `Changed files:\n${changedFiles.join('\n')}\n\nReturn findings with a concrete failure scenario and the owner agent for each.`,
    { agentType: reviewer, label: reviewer, phase: 'Review', schema: FINDINGS_SCHEMA },
  ),
  (review, reviewer) => {
    const all = (review && review.findings) || []
    const serious = all.filter(f => f.severity === 'critical' || f.severity === 'high')
    advisory.push(...all.filter(f => !serious.includes(f)).map(f => ({ ...f, reviewer })))
    return parallel(serious.map(f => () =>
      agent(
        `A ${reviewer} reported this ${f.severity} issue in the dental clinic app:\n` +
        `${f.title}\nAt: ${f.file}${f.line ? ':' + f.line : ''}\nScenario: ${f.scenario}\n\n` +
        `Read the code and try to REFUTE it. Is the scenario actually reachable with the code as written? ` +
        `Default to real=false if you cannot confirm the failure path.`,
        { label: `verify:${f.file.split('/').pop()}`, phase: 'Verify', schema: VERDICT_SCHEMA },
      ).then(v => ({ ...f, reviewer, verdict: v }))))
  },
)
const confirmed = reviewed.flat().filter(Boolean).filter(f => f.verdict && f.verdict.real)
log(`Review: ${confirmed.length} confirmed high/critical, ${advisory.length} medium/low advisory (not auto-fixed)`)

// ---------------------------------------------------------------- Fix (fan-out) → Final (fan-in)
let final = integration
if (confirmed.length) {
  await fixByOwner(confirmed.map(f => ({
    owner: f.owner,
    task: `[${f.severity}, from ${f.reviewer}] ${f.title} at ${f.file}${f.line ? ':' + f.line : ''}. Scenario: ${f.scenario}. Suggested fix: ${f.fix}`,
  })), 'Fix', 1)
  final = await integrate('Final', 'integrator:final', reportText())
  for (let round = 2; final && final.status === 'red' && final.issues.length && round <= maxFixRounds + 1; round++) {
    await fixByOwner(final.issues, 'Final', round)
    final = await integrate('Final', `integrator:final:r${round}`, reportText())
  }
}

phase('Final')
let e2e = null
if (runE2E && final && final.status === 'green') {
  e2e = await agent(
    `Run end-to-end journeys for the "${feature}" feature (spec: ${plan.specPath}). Report PASS/FAIL per journey with failing step, URL and screenshot path.`,
    { agentType: 'e2e-tester', label: 'e2e-tester', phase: 'Final' },
  )
}

return {
  spec: plan.specPath,
  plan: plan.planPath,
  workstreams: Object.entries(reports).map(([id, r]) => ({ id, status: r.status, summary: r.summary })),
  integration: final && { status: final.status, checks: final.checks, remaining: final.issues },
  confirmedFindings: confirmed.map(f => ({ severity: f.severity, file: f.file, title: f.title, owner: f.owner })),
  advisoryFindings: advisory.map(f => ({ severity: f.severity, file: f.file, title: f.title, owner: f.owner })),
  e2e,
}
