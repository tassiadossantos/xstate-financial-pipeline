export { financialPipelineMachine } from './machine/pipeline-machine.js';
export type { PipelineContext, PipelineEvent, PipelineState } from './types/context.js';
export type {
  Transaction,
  RiskAssessment,
  ComplianceCheck,
  ApprovalDecision,
  AuditEntry,
  RiskFactor,
  TransactionAmount,
  RiskScore,
  ComplianceLevel,
} from './types/index.js';

export {
  createPipelineInterpreter,
  executeRiskCheck,
  executeComplianceCheck,
  approveTransaction,
  rejectTransaction,
  escalateTransaction,
  suspendTransaction,
  resumeTransaction,
  cancelTransaction,
} from './services/pipeline-service.js';

export type { PipelineInterpreter } from './services/pipeline-service.js';

export {
  isHighRisk,
  isCriticalRisk,
  isHighValue,
  isSanctionedCountry,
  hasAmlPassed,
  hasKycVerified,
  hasSanctionsClear,
  hasPepScreening,
  isComplianceComplete,
  canApprove,
  mustEscalate,
  canRetry,
  isDeadlineApproaching,
  isExpired,
  getRiskLevel,
} from './guards/risk-guards.js';

export { createRiskActor } from './actors/risk-actor.js';
export { createComplianceActor } from './actors/compliance-actor.js';
