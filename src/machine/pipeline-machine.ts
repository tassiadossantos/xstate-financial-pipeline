import { setup, assign } from 'xstate';
import type { PipelineContext, PipelineEvent } from '../types/context.js';
import type { Transaction, AuditEntry } from '../types/index.js';

const MAX_RETRIES = 3;
const TIMEOUT_MINUTES = 60;

function createAuditEntry(state: string, event: string, metadata: Record<string, unknown> = {}): AuditEntry {
  return {
    timestamp: new Date(),
    state,
    event,
    metadata,
  };
}

export const financialPipelineMachine = setup({
  types: {
    context: {} as PipelineContext,
    events: {} as PipelineEvent,
  },
  guards: {
    isHighRisk: ({ context }) => {
      const score = context.riskAssessment?.score;
      if (score === null || score === undefined) return false;
      return (score as number) >= 70;
    },
    isCriticalRisk: ({ context }) => {
      const score = context.riskAssessment?.score;
      if (score === null || score === undefined) return false;
      return (score as number) >= 90;
    },
    canApprove: ({ context, event }) => {
      if (!context.transaction) return false;
      const check = event.type === 'COMPLIANCE_COMPLETE' ? event.check : context.complianceCheck;
      const assessment = context.riskAssessment;
      const hasCompliance = check !== null &&
        check.amlPassed &&
        check.kycVerified &&
        check.sanctionsClear &&
        check.pepScreening;
      const isCritical = assessment !== null && (assessment.score as number) >= 90;
      const sanctioned = ['KP', 'IR', 'SY', 'CU'];
      const isSanctioned = sanctioned.includes(context.transaction.originCountry) ||
        sanctioned.includes(context.transaction.destinationCountry);
      return hasCompliance && !isCritical && !isSanctioned;
    },
    mustEscalate: ({ context, event }) => {
      if (!context.transaction) return false;
      const check = event.type === 'COMPLIANCE_COMPLETE' ? event.check : context.complianceCheck;
      const assessment = context.riskAssessment;
      const isHigh = assessment !== null && (assessment.score as number) >= 70;
      const isHighValue = (context.transaction.amount as number) >= 10000;
      const needsCompliance = check === null ||
        !check.amlPassed ||
        !check.kycVerified;
      return isHigh || isHighValue || needsCompliance;
    },
    canRetry: ({ context }) => context.retryCount < context.maxRetries,
    isExpired: ({ context }) => new Date() > context.deadline,
    hasComplianceFailed: ({ context }) => context.complianceCheck === null,
    hasRiskFailed: ({ context }) => context.riskAssessment === null,
  },
  actions: {
    initializeContext: assign({
      transaction: ({ event }) => {
        if (event.type === 'SUBMIT') {
          return event.transaction;
        }
        return null as unknown as Transaction;
      },
      startTime: () => new Date(),
      deadline: () => {
        const deadline = new Date();
        deadline.setMinutes(deadline.getMinutes() + TIMEOUT_MINUTES);
        return deadline;
      },
      auditTrail: ({ context, event }) => {
        if (event.type === 'SUBMIT') {
          return [...context.auditTrail, createAuditEntry('idle', 'SUBMIT', { transactionId: event.transaction.id })];
        }
        return context.auditTrail;
      },
    }),
    setRiskAssessment: assign({
      riskAssessment: ({ event }) => {
        if (event.type === 'RISK_CHECK_COMPLETE') {
          return event.assessment;
        }
        return null;
      },
      auditTrail: ({ context, event }) => {
        if (event.type === 'RISK_CHECK_COMPLETE') {
          return [...context.auditTrail, createAuditEntry('riskCheck', 'RISK_CHECK_COMPLETE', { score: event.assessment.score })];
        }
        return context.auditTrail;
      },
    }),
    setComplianceCheck: assign({
      complianceCheck: ({ event }) => {
        if (event.type === 'COMPLIANCE_COMPLETE') {
          return event.check;
        }
        return null;
      },
      auditTrail: ({ context, event }) => {
        if (event.type === 'COMPLIANCE_COMPLETE') {
          return [...context.auditTrail, createAuditEntry('complianceReview', 'COMPLIANCE_COMPLETE', { level: event.check.level })];
        }
        return context.auditTrail;
      },
    }),
    setApproval: assign({
      approvalDecision: ({ event }) => {
        if (event.type === 'APPROVE' || event.type === 'REJECT') {
          return event.decision;
        }
        return null;
      },
      auditTrail: ({ context, event }) => {
        if (event.type === 'APPROVE' || event.type === 'REJECT') {
          return [...context.auditTrail, createAuditEntry('approval', event.type, { approver: event.decision.approver })];
        }
        return context.auditTrail;
      },
    }),
    incrementRetry: assign({
      retryCount: ({ context }) => context.retryCount + 1,
      auditTrail: ({ context }) => [...context.auditTrail, createAuditEntry('retry', 'RETRY', { retryCount: context.retryCount + 1 })],
    }),
    escalate: assign({
      escalationLevel: ({ context }) => context.escalationLevel + 1,
      auditTrail: ({ context, event }) => {
        const reason = event.type === 'ESCALATE' ? event.reason : 'Unknown';
        return [...context.auditTrail, createAuditEntry('escalated', 'ESCALATE', { reason, level: context.escalationLevel + 1 })];
      },
    }),
    suspend: assign({
      auditTrail: ({ context, event }) => {
        const reason = event.type === 'SUSPEND' ? event.reason : 'Unknown';
        return [...context.auditTrail, createAuditEntry('suspended', 'SUSPEND', { reason })];
      },
    }),
    recordTimeout: assign({
      auditTrail: ({ context }) => [...context.auditTrail, createAuditEntry('failed', 'TIMEOUT', { deadline: context.deadline })],
    }),
    recordCancel: assign({
      auditTrail: ({ context }) => [...context.auditTrail, createAuditEntry('cancelled', 'CANCEL', {})],
    }),
  },
}).createMachine({
  id: 'financialPipeline',
  initial: 'idle',
  context: {
    transaction: null as unknown as Transaction,
    riskAssessment: null,
    complianceCheck: null,
    approvalDecision: null,
    auditTrail: [],
    retryCount: 0,
    maxRetries: MAX_RETRIES,
    escalationLevel: 0,
    startTime: new Date(),
    deadline: new Date(),
  },
  states: {
    idle: {
      on: {
        SUBMIT: {
          target: 'pending',
          actions: 'initializeContext',
        },
      },
    },
    pending: {
      on: {
        RISK_CHECK_COMPLETE: {
          target: 'riskCheck',
          actions: 'setRiskAssessment',
        },
        RISK_CHECK_FAILED: {
          target: 'failed',
        },
        TIMEOUT: {
          target: 'failed',
          actions: 'recordTimeout',
        },
      },
    },
    riskCheck: {
      on: {
        RISK_CHECK_COMPLETE: {
          target: 'complianceReview',
          actions: 'setRiskAssessment',
        },
        RISK_CHECK_FAILED: [
          {
            guard: 'canRetry',
            target: 'riskCheck',
            actions: 'incrementRetry',
          },
          {
            target: 'failed',
          },
        ],
        TIMEOUT: {
          target: 'failed',
          actions: 'recordTimeout',
        },
      },
    },
    complianceReview: {
      on: {
        COMPLIANCE_COMPLETE: [
          {
            guard: 'canApprove',
            target: 'approval',
            actions: 'setComplianceCheck',
          },
          {
            guard: 'mustEscalate',
            target: 'escalated',
            actions: ['setComplianceCheck', 'escalate'],
          },
          {
            target: 'rejected',
            actions: 'setComplianceCheck',
          },
        ],
        COMPLIANCE_FAILED: [
          {
            guard: 'canRetry',
            target: 'complianceReview',
            actions: 'incrementRetry',
          },
          {
            target: 'failed',
          },
        ],
        TIMEOUT: {
          target: 'failed',
          actions: 'recordTimeout',
        },
        CANCEL: {
          target: 'cancelled',
          actions: 'recordCancel',
        },
      },
    },
    approval: {
      on: {
        APPROVE: {
          target: 'approved',
          actions: 'setApproval',
        },
        REJECT: {
          target: 'rejected',
          actions: 'setApproval',
        },
        ESCALATE: {
          target: 'escalated',
          actions: 'escalate',
        },
        TIMEOUT: {
          target: 'failed',
          actions: 'recordTimeout',
        },
      },
    },
    approved: {
      type: 'final',
    },
    rejected: {
      type: 'final',
    },
    escalated: {
      on: {
        APPROVE: {
          target: 'approved',
          actions: 'setApproval',
        },
        REJECT: {
          target: 'rejected',
          actions: 'setApproval',
        },
        RESUME: {
          target: 'approval',
        },
        SUSPEND: {
          target: 'suspended',
          actions: 'suspend',
        },
      },
    },
    suspended: {
      on: {
        RESUME: {
          target: 'approval',
        },
        CANCEL: {
          target: 'cancelled',
          actions: 'recordCancel',
        },
      },
    },
    paid: {
      type: 'final',
    },
    failed: {
      type: 'final',
    },
    cancelled: {
      type: 'final',
    },
  },
});
