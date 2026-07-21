import { interpret } from 'xstate';
import { financialPipelineMachine } from './machine/pipeline-machine.js';
import type { Transaction, RiskAssessment, ComplianceCheck } from './types/index.js';

const C = {
  r: '\x1b[0m',
  b: '\x1b[1m',
  R: '\x1b[31m',
  G: '\x1b[32m',
  Y: '\x1b[33m',
  B: '\x1b[34m',
  M: '\x1b[35m',
  C: '\x1b[36m',
};

const log = (c: string, m: string) => console.log(`${c}${m}${C.r}`);
const hr = () => log(C.C, '═'.repeat(60));

function mkTx(o: Partial<Transaction> = {}): Transaction {
  return {
    id: `TX-${Date.now()}`, amount: 5000, currency: 'USD',
    originCountry: 'US', destinationCountry: 'GB',
    timestamp: new Date(), metadata: { kycVerified: true, pepScreened: true },
    ...o,
  };
}

function mkRisk(score: number): RiskAssessment {
  return {
    score: score as RiskAssessment['score'],
    factors: [{ type: 'AMOUNT', weight: 10, description: 'Amount' }],
    timestamp: new Date(),
  };
}

function mkCompliance(o: Partial<ComplianceCheck> = {}): ComplianceCheck {
  return {
    amlPassed: true, kycVerified: true, sanctionsClear: true,
    pepScreening: true, level: 'STANDARD', timestamp: new Date(), ...o,
  };
}

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

async function scenario(name: string, tx: Transaction, riskScore: number, comp: Partial<ComplianceCheck> = {}) {
  hr();
  log(C.b + C.M, `\n📋 ${name}`);
  log(C.C, `   $${tx.amount} ${tx.currency} (${tx.originCountry}→${tx.destinationCountry}) Risk:${riskScore}`);
  console.log();

  let state = 'idle';
  const actor = interpret(financialPipelineMachine).start();

  actor.subscribe((s) => {
    const prev = state;
    state = s.value as string;
    if (prev !== state) log(C.Y, `   ➜ ${state}`);
  });

  await sleep(200);
  log(C.B, '   ⏳ SUBMIT');
  actor.send({ type: 'SUBMIT', transaction: tx });
  await sleep(200);

  log(C.B, '   ⏳ RISK_CHECK_COMPLETE');
  actor.send({ type: 'RISK_CHECK_COMPLETE', assessment: mkRisk(riskScore) });
  await sleep(200);

  log(C.B, '   ⏳ RISK_CHECK_COMPLETE (complianceReview)');
  actor.send({ type: 'RISK_CHECK_COMPLETE', assessment: mkRisk(riskScore) });
  await sleep(200);

  log(C.B, '   ⏳ COMPLIANCE_COMPLETE');
  actor.send({ type: 'COMPLIANCE_COMPLETE', check: mkCompliance(comp) });
  await sleep(200);

  if (state === 'approval') {
    log(C.B, '   ⏳ APPROVE');
    actor.send({ type: 'APPROVE', decision: { approved: true, approver: 'analyst', timestamp: new Date() } });
    await sleep(200);
  } else if (state === 'escalated') {
    log(C.Y, '   ⚠️  ESCALADO — enviando APPROVE manual');
    actor.send({ type: 'APPROVE', decision: { approved: true, approver: 'senior', timestamp: new Date() } });
    await sleep(200);
  }

  const ctx = actor.getSnapshot().context;
  const final = actor.getSnapshot().value;

  console.log();
  if (final === 'approved') log(C.G + C.b, `   ✅ RESULTADO: APROVADO`);
  else if (final === 'rejected') log(C.R + C.b, `   ❌ RESULTADO: REJEITADO`);
  else log(C.Y + C.b, `   ⚠️  RESULTADO: ${String(final).toUpperCase()}`);

  log(C.C, `   📜 Audit trail (${ctx.auditTrail.length} eventos):`);
  for (const e of ctx.auditTrail) console.log(`      ${C.C}[${e.event}]${C.r} → ${e.state}`);

  actor.stop();
}

async function main() {
  console.log();
  hr();
  log(C.b + C.M, '🏦 XState Financial Approval Pipeline — DEMO');
  hr();

  await scenario('1. Baixo Risco — APROVADO', mkTx({ amount: 5000 }), 30);
  await sleep(400);
  await scenario('2. Alto Risco — ESCALADO', mkTx({ amount: 50000 }), 75);
  await sleep(400);
  await scenario('3. País Sancionado — ESCALADO', mkTx({ amount: 1000, originCountry: 'IR' }), 20, { amlPassed: false });
  await sleep(400);
  await scenario('4. Risco Crítico — ESCALADO', mkTx({ amount: 100000 }), 95);

  hr();
  log(C.G + C.b, '\n✅ Demo concluída! Execute: npm run demo\n');
}

main().catch(console.error);
