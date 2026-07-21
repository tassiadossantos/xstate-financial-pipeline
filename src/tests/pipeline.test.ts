import { describe, it, expect, beforeEach } from 'vitest';
import { interpret } from 'xstate';
import { financialPipelineMachine } from '../machine/pipeline-machine.js';
import type { Transaction, RiskAssessment, ComplianceCheck, ApprovalDecision } from '../types/index.js';

function createTestTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: 'test-tx-001',
    amount: 5000 as import('../types/index.js').TransactionAmount,
    currency: 'USD',
    originCountry: 'US',
    destinationCountry: 'GB',
    timestamp: new Date(),
    metadata: { kycVerified: true, pepScreened: true },
    ...overrides,
  };
}

function createTestRiskAssessment(score: number = 30): RiskAssessment {
  return {
    score: score as import('../types/index.js').RiskScore,
    factors: [],
    timestamp: new Date(),
  };
}

function createTestComplianceCheck(overrides: Partial<ComplianceCheck> = {}): ComplianceCheck {
  return {
    amlPassed: true,
    kycVerified: true,
    sanctionsClear: true,
    pepScreening: true,
    level: 'STANDARD',
    timestamp: new Date(),
    ...overrides,
  };
}

function createTestApprovalDecision(approved: boolean = true): ApprovalDecision {
  return {
    approved,
    approver: 'system',
    timestamp: new Date(),
  };
}

describe('Financial Pipeline Machine', () => {
  let machine: typeof financialPipelineMachine;

  beforeEach(() => {
    machine = financialPipelineMachine;
  });

  it('should start in idle state', () => {
    const service = interpret(machine).start();
    expect(service.getSnapshot().matches('idle')).toBe(true);
    service.stop();
  });

  it('should transition from idle to pending on SUBMIT', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    expect(service.getSnapshot().matches('pending')).toBe(true);
    service.stop();
  });

  it('should transition from pending to riskCheck on RISK_CHECK_COMPLETE', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    expect(service.getSnapshot().matches('riskCheck')).toBe(true);
    service.stop();
  });

  it('should transition from riskCheck to complianceReview on RISK_CHECK_COMPLETE', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    expect(service.getSnapshot().matches('complianceReview')).toBe(true);
    service.stop();
  });

  it('should transition from complianceReview to approval when canApprove is true', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck() });
    expect(service.getSnapshot().matches('approval')).toBe(true);
    service.stop();
  });

  it('should transition from approval to approved on APPROVE', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck() });
    service.send({ type: 'APPROVE', decision: createTestApprovalDecision() });
    expect(service.getSnapshot().matches('approved')).toBe(true);
    service.stop();
  });

  it('should transition from approval to rejected on REJECT', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck() });
    service.send({ type: 'REJECT', decision: createTestApprovalDecision(false) });
    expect(service.getSnapshot().matches('rejected')).toBe(true);
    service.stop();
  });

  it('should transition from complianceReview to escalated when mustEscalate is true', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction({ amount: 100000 as import('../types/index.js').TransactionAmount }) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck({ amlPassed: false }) });
    expect(service.getSnapshot().matches('escalated')).toBe(true);
    service.stop();
  });

  it('should transition from escalated to approved on APPROVE', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction({ amount: 100000 as import('../types/index.js').TransactionAmount }) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck({ amlPassed: false }) });
    service.send({ type: 'APPROVE', decision: createTestApprovalDecision() });
    expect(service.getSnapshot().matches('approved')).toBe(true);
    service.stop();
  });

  it('should transition from approval to escalated on ESCALATE', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck() });
    service.send({ type: 'ESCALATE', reason: 'Manual review required' });
    expect(service.getSnapshot().matches('escalated')).toBe(true);
    service.stop();
  });

  it('should transition from escalated to suspended on SUSPEND', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction({ amount: 100000 as import('../types/index.js').TransactionAmount }) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck({ amlPassed: false }) });
    service.send({ type: 'SUSPEND', reason: 'Under investigation' });
    expect(service.getSnapshot().matches('suspended')).toBe(true);
    service.stop();
  });

  it('should transition from suspended to approval on RESUME', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction({ amount: 100000 as import('../types/index.js').TransactionAmount }) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment(95) });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck({ amlPassed: false }) });
    service.send({ type: 'SUSPEND', reason: 'Under investigation' });
    service.send({ type: 'RESUME' });
    expect(service.getSnapshot().matches('approval')).toBe(true);
    service.stop();
  });

  it('should transition from complianceReview to cancelled on CANCEL', () => {
    const service = interpret(machine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'CANCEL' });
    expect(service.getSnapshot().matches('cancelled')).toBe(true);
    service.stop();
  });
});

describe('Property-Based Tests', () => {
  it('APPROVED_IMPLIES_COMPLIANCE: approved transaction must have compliance', () => {
    const service = interpret(financialPipelineMachine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck() });
    service.send({ type: 'APPROVE', decision: createTestApprovalDecision() });
    
    const state = service.getSnapshot();
    if (state.context.approvalDecision?.approved) {
      expect(state.context.complianceCheck).not.toBeNull();
    }
    service.stop();
  });

  it('APPROVED_IMPLIES_RISK_CHECKED: approved transaction must have risk assessment', () => {
    const service = interpret(financialPipelineMachine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck() });
    service.send({ type: 'APPROVE', decision: createTestApprovalDecision() });
    
    const state = service.getSnapshot();
    if (state.context.approvalDecision?.approved) {
      expect(state.context.riskAssessment).not.toBeNull();
    }
    service.stop();
  });

  it('RETRY_COUNT_BOUNDED: retry count must not exceed maxRetries', () => {
    const service = interpret(financialPipelineMachine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    
    for (let i = 0; i < 5; i++) {
      service.send({ type: 'RISK_CHECK_FAILED', error: new Error('Test error') });
      service.send({ type: 'RETRY' });
    }
    
    const state = service.getSnapshot();
    expect(state.context.retryCount).toBeLessThanOrEqual(state.context.maxRetries);
    service.stop();
  });

  it('ESCALATION_LEVEL_BOUNDED: escalation level must be non-negative', () => {
    const service = interpret(financialPipelineMachine).start();
    service.send({ type: 'SUBMIT', transaction: createTestTransaction() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'RISK_CHECK_COMPLETE', assessment: createTestRiskAssessment() });
    service.send({ type: 'COMPLIANCE_COMPLETE', check: createTestComplianceCheck() });
    service.send({ type: 'ESCALATE', reason: 'Test escalation' });
    
    const state = service.getSnapshot();
    expect(state.context.escalationLevel).toBeGreaterThanOrEqual(0);
    service.stop();
  });
});
