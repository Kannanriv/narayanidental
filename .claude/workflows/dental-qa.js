export const meta = {
  name: 'dental-qa',
  description: 'QA fan-out: e2e setup, 17 UI/UX/flow/architecture/security reviewers and e2e testers in parallel, qa-lead fan-in, verify, optional fix and retest',
  whenToUse: 'Testing the Dental Clinic app end to end. The app must already be running. args: { baseUrl?: string, only?: string[], fix?: boolean }',
  phases: [
    { title: 'Setup', detail: 'e2e-tester: Playwright config, fixtures, smoke' },
    { title: 'Test', detail: 'reviewers and e2e testers fan out in parallel' },
    { title: 'Triage', detail: 'qa-lead dedupes and writes docs/qa/REPORT.md' },
    { title: 'Verify', detail: 'one skeptic per blocker/critical/high finding' },
    { title: 'Fix', detail: 'build agents fix confirmed findings by owner' },
    { title: 'Retest', detail: 'reporting testers re-run, integrator re-checks' },
  ],
}

const REVIEWERS = [
  'ui-design-reviewer', 'ux-heuristics-auditor', 'interaction-ux-tester', 'user-flow-tester',
  'first-impression-tester', 'architecture-reviewer', 'code-reviewer', 'security-auditor', 'perf-a11y-auditor',
]
const E2E = [
  'e2e-public-site', 'e2e-booking', 'e2e-patient-portal', 'e2e-staff-ops',
  'e2e-billing-payments', 'e2e-admin-cms', 'e2e-access-control', 'e2e-responsive-a11y',
]
const OWNERS = ['db-engineer', 'api-engineer', 'auth-engineer', 'payments-engineer', 'ui-engineer', 'dashboard-engineer', 'test-engineer']
const SEVERITIES = ['blocker', 'critical', 'high', 'medium', 'low']

const baseUrl = (args && args.baseUrl) || 'http://localhost:3000'
const only = args && args.only
const doFix = !!(args && args.fix)
const testers = [...REVIEWERS, ...E2E].filter(a => !only || only.includes(a))

const FINDING = {
  type: 'object',
  properties: {
    severity: { type: 'string', enum: SEVERITIES },
    category: { type: 'string' },
    route: { type: 'string' },
    title: { type: 'string' },
    steps: { type: 'string' },
    expected: { type: 'string' },
    actual: { type: 'string' },
    evidence: { type: 'string' },
    owner: { type: 'string', enum: OWNERS },
    fix: { type: 'string' },
  },
  required: ['severity', 'category', 'title', 'steps', 'actual', 'evidence', 'owner', 'fix'],
}
const TEST_SCHEMA = {
  type: 'object',
  properties: {
    status: { type: 'string', enum: ['done', 'blocked'] },
    summary: { type: 'string', description: 'What was covered, pass/fail counts, what was not covered' },
    findings: { type: 'array', items: FINDING },
  },
  required: ['status', 'summary', 'findings'],
}
const TRIAGE_SCHEMA = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['ship', 'ship with fixes', 'do not ship'] },
    reportPath: { type: 'string' },
    gaps: { type: 'array', items: { type: 'string' } },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: { ...FINDING.properties, id: { type: 'string' }, reporters: { type: 'array', items: { type: 'string' } } },
        required: [...FINDING.required, 'id', 'reporters'],
      },
    },
  },
  required: ['verdict', 'reportPath', 'gaps', 'findings'],
}
const VERDICT_SCHEMA = {
  type: 'object',
  properties: { real: { type: 'boolean' }, reason: { type: 'string' } },
  required: ['real', 'reason'],
}
const SETUP_SCHEMA = {
  type: 'object',
  properties: {
    reachable: { type: 'boolean' },
    fixtureApi: { type: 'string' },
    smoke: { type: 'string' },
  },
  required: ['reachable', 'fixtureApi', 'smoke'],
}

// ---------------------------------------------------------------- Setup (wave 0)
phase('Setup')
const setup = await agent(
  `BASE_URL is ${baseUrl}. Set up or update the Playwright foundation (config, fixtures, shared page objects, smoke suite) and run the smoke suite. ` +
  `Report whether the app is reachable, the fixture API the area testers must use, and the smoke results.`,
  { agentType: 'e2e-tester', label: 'e2e-tester:setup', schema: SETUP_SCHEMA },
)
if (!setup || !setup.reachable) {
  log(`App not reachable at ${baseUrl}. Start it (npm run db:start, npm run dev) and re-run.`)
  return { stoppedAt: 'Setup', setup }
}

// ---------------------------------------------------------------- Test (fan-out)
log(`Fanning out ${testers.length} testers against ${baseUrl}`)
const results = await parallel(testers.map(name => () =>
  agent(
    `BASE_URL is ${baseUrl}. Run your full scope from your agent instructions and the qa contract.\n` +
    `Shared e2e fixture API (from e2e-tester):\n${setup.fixtureApi}\n\n` +
    `Write your report to docs/qa/${name}.md and return your findings.`,
    { agentType: name, label: name, phase: 'Test', schema: TEST_SCHEMA },
  ).then(r => r && { name, ...r })))
const done = results.filter(Boolean)
const missing = testers.filter(t => !done.find(d => d.name === t))
const blocked = done.filter(d => d.status === 'blocked').map(d => d.name)
if (missing.length) log(`No result from: ${missing.join(', ')}`)
if (blocked.length) log(`Blocked: ${blocked.join(', ')}`)
log(`Raw findings: ${done.reduce((n, d) => n + d.findings.length, 0)} from ${done.length} testers`)

// ---------------------------------------------------------------- Triage (fan-in)
phase('Triage')
const triage = await agent(
  `Consolidate the QA run. Tester results (JSON):\n${JSON.stringify(done.map(d => ({ agent: d.name, status: d.status, summary: d.summary, findings: d.findings })))}\n\n` +
  `Testers with no result: ${missing.join(', ') || 'none'}. Write docs/qa/REPORT.md and return the deduped findings.`,
  { agentType: 'qa-lead', label: 'qa-lead', schema: TRIAGE_SCHEMA },
)
if (!triage) return { stoppedAt: 'Triage', testers: done.map(d => ({ name: d.name, status: d.status })) }

// ---------------------------------------------------------------- Verify (fan-out per serious finding)
const serious = triage.findings.filter(f => ['blocker', 'critical', 'high'].includes(f.severity))
const lesser = triage.findings.length - serious.length
const verified = await parallel(serious.map(f => () =>
  agent(
    `QA reported this ${f.severity} issue in the Narayani Dental Clinic app at ${baseUrl}:\n${f.title}\nRoute: ${f.route || '-'}\n` +
    `Steps:\n${f.steps}\nActual: ${f.actual}\nEvidence: ${f.evidence}\n\n` +
    `Try to REFUTE it: reproduce the steps (use playwright-cli with session -s=verify-${f.id}, and read the code). ` +
    `Don't change any code or data beyond what the steps require. Return real=false if it does not reproduce or the behaviour is intended.`,
    { label: `verify:${f.id}`, phase: 'Verify', schema: VERDICT_SCHEMA },
  ).then(v => ({ ...f, verdict: v }))))
const confirmed = verified.filter(Boolean).filter(f => f.verdict && f.verdict.real)
log(`Verify: ${confirmed.length}/${serious.length} serious findings confirmed; ${lesser} medium/low kept as advisory in the report`)

if (!doFix || !confirmed.length) {
  return {
    verdict: triage.verdict, report: triage.reportPath, gaps: triage.gaps, blocked, missing,
    confirmed: confirmed.map(f => ({ id: f.id, severity: f.severity, title: f.title, owner: f.owner })),
    refuted: verified.filter(Boolean).filter(f => !(f.verdict && f.verdict.real)).map(f => ({ id: f.id, title: f.title, reason: f.verdict && f.verdict.reason })),
    advisoryCount: lesser,
  }
}

// ---------------------------------------------------------------- Fix (fan-out by owner)
phase('Fix')
const byOwner = {}
for (const f of confirmed) (byOwner[f.owner] = byOwner[f.owner] || []).push(f)
const fixes = await parallel(Object.entries(byOwner).map(([owner, items]) => () =>
  agent(
    `Fix these confirmed QA findings in files you own (see CLAUDE.md and docs/plans/narayani-v1.md). ` +
    `For each, write a failing unit/integration test first where practical, then fix, then run your tests.\n\n` +
    items.map(f => `- [${f.id}] (${f.severity}) ${f.title}\n  Route: ${f.route || '-'}\n  Steps: ${f.steps}\n  Actual: ${f.actual}\n  Suggested fix: ${f.fix}`).join('\n'),
    { agentType: owner, label: `fix:${owner}`, phase: 'Fix' },
  ).then(r => ({ owner, report: r }))))

// ---------------------------------------------------------------- Retest (fan-out, then fan-in)
phase('Retest')
const integration = await agent(
  `QA fixes just landed from: ${Object.keys(byOwner).join(', ')}. Run the full check sequence and fix glue only. Report status and remaining issues.`,
  { agentType: 'integrator', label: 'integrator', phase: 'Retest' },
)
const retesters = [...new Set(confirmed.flatMap(f => f.reporters))].filter(r => E2E.includes(r) || REVIEWERS.includes(r))
const retests = await parallel(retesters.map(name => () =>
  agent(
    `BASE_URL is ${baseUrl}. These findings you reported were fixed: ${confirmed.filter(f => f.reporters.includes(name)).map(f => `[${f.id}] ${f.title}`).join('; ')}. ` +
    `Re-run the relevant specs or checks and report which are now resolved and which still fail.`,
    { agentType: name, label: `retest:${name}`, phase: 'Retest', schema: TEST_SCHEMA },
  ).then(r => r && { name, ...r })))

return {
  verdict: triage.verdict, report: triage.reportPath, gaps: triage.gaps,
  confirmed: confirmed.map(f => ({ id: f.id, severity: f.severity, title: f.title, owner: f.owner })),
  advisoryCount: lesser,
  fixedBy: fixes.filter(Boolean).map(f => f.owner),
  integration,
  retest: retests.filter(Boolean).map(r => ({ name: r.name, status: r.status, stillFailing: r.findings.length, summary: r.summary })),
}
