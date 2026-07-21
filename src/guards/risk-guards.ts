import type { PipelineContext } from '../types/context.js';
import type { RiskScore } from '../types/index.js';

const HIGH_RISK_THRESHOLD: RiskScore = 70 as RiskScore;
const CRITICAL_RISK_THRESHOLD: RiskScore = 90 as RiskScore;
const HIGH_VALUE_THRESHOLD = 10000;
const SANCTIONED_COUNTRIES = ['KP', 'IR', 'SY', 'CU'] as const;

export function isHighRisk(context: PipelineContext): boolean {
  const score = context.riskAssessment?.score;
  if (score === null || score === undefined) return false;
  return (score as number) >= (HIGH_RISK_THRESHOLD as number);
}

export function isCriticalRisk(context: PipelineContext): boolean {
  const score = context.riskAssessment?.score;
  if (score === null || score === undefined) return false;
  return (score as number) >= (CRITICAL_RISK_THRESHOLD as number);
}

export function isHighValue(context: PipelineContext): boolean {
  return (context.transaction.amount as number) >= HIGH_VALUE_THRESHOLD;
}

export function isSanctionedCountry(context: PipelineContext): boolean {
  const { originCountry, destinationCountry } = context.transaction;
  return (
    SANCTIONED_COUNTRIES.includes(originCountry as typeof SANCTIONED_COUNTRIES[number]) ||
    SANCTIONED_COUNTRIES.includes(destinationCountry as typeof SANCTIONED_COUNTRIES[number])
  );
}

export function hasAmlPassed(context: PipelineContext): boolean {
  return context.complianceCheck?.amlPassed === true;
}

export function hasKycVerified(context: PipelineContext): boolean {
  return context.complianceCheck?.kycVerified === true;
}

export function hasSanctionsClear(context: PipelineContext): boolean {
  return context.complianceCheck?.sanctionsClear === true;
}

export function hasPepScreening(context: PipelineContext): boolean {
  return context.complianceCheck?.pepScreening === true;
}

export function isComplianceComplete(context: PipelineContext): boolean {
  return (
    hasAmlPassed(context) &&
    hasKycVerified(context) &&
    hasSanctionsClear(context) &&
    hasPepScreening(context)
  );
}

export function canApprove(context: PipelineContext): boolean {
  return (
    isComplianceComplete(context) &&
    !isCriticalRisk(context) &&
    !isSanctionedCountry(context)
  );
}

export function mustEscalate(context: PipelineContext): boolean {
  return (
    isHighRisk(context) ||
    isHighValue(context) ||
    !isComplianceComplete(context)
  );
}

export function canRetry(context: PipelineContext): boolean {
  return context.retryCount < context.maxRetries;
}

export function isDeadlineApproaching(context: PipelineContext): boolean {
  const now = new Date();
  const timeLeft = context.deadline.getTime() - now.getTime();
  const thirtyMinutes = 30 * 60 * 1000;
  return timeLeft <= thirtyMinutes;
}

export function isExpired(context: PipelineContext): boolean {
  return new Date() > context.deadline;
}

export function getRiskLevel(context: PipelineContext): 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' {
  const score = context.riskAssessment?.score;
  if (score === null || score === undefined) return 'LOW';
  
  const scoreNum = score as number;
  if (scoreNum >= (CRITICAL_RISK_THRESHOLD as number)) return 'CRITICAL';
  if (scoreNum >= (HIGH_RISK_THRESHOLD as number)) return 'HIGH';
  if (scoreNum >= 40) return 'MEDIUM';
  return 'LOW';
}
