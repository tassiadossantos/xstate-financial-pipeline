import type {
  Transaction,
  RiskAssessment,
  ComplianceCheck,
  AuditEntry,
  ApprovalDecision,
} from './index.js';

export interface PipelineContext {
  readonly transaction: Transaction;
  readonly riskAssessment: RiskAssessment | null;
  readonly complianceCheck: ComplianceCheck | null;
  readonly approvalDecision: ApprovalDecision | null;
  readonly auditTrail: readonly AuditEntry[];
  readonly retryCount: number;
  readonly maxRetries: number;
  readonly escalationLevel: number;
  readonly startTime: Date;
  readonly deadline: Date;
}

export type PipelineEvent =
  | { type: 'SUBMIT'; transaction: Transaction }
  | { type: 'RISK_CHECK_COMPLETE'; assessment: RiskAssessment }
  | { type: 'RISK_CHECK_FAILED'; error: Error }
  | { type: 'COMPLIANCE_COMPLETE'; check: ComplianceCheck }
  | { type: 'COMPLIANCE_FAILED'; error: Error }
  | { type: 'APPROVE'; decision: ApprovalDecision }
  | { type: 'REJECT'; decision: ApprovalDecision }
  | { type: 'ESCALATE'; reason: string }
  | { type: 'SUSPEND'; reason: string }
  | { type: 'RESUME' }
  | { type: 'TIMEOUT' }
  | { type: 'RETRY' }
  | { type: 'CANCEL' };

export type PipelineState =
  | 'idle'
  | 'pending'
  | 'riskCheck'
  | 'complianceReview'
  | 'approval'
  | 'approved'
  | 'rejected'
  | 'escalated'
  | 'suspended'
  | 'paid'
  | 'failed'
  | 'cancelled';
