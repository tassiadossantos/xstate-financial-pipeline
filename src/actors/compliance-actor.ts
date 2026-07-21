import type { PipelineContext } from '../types/context.js';
import type { ComplianceCheck, ComplianceLevel } from '../types/index.js';

function determineComplianceLevel(amount: number): ComplianceLevel {
  if (amount >= 100000) return 'MAXIMUM';
  if (amount >= 10000) return 'ENHANCED';
  return 'STANDARD';
}

function checkAml(context: PipelineContext): boolean {
  const amount = context.transaction.amount as number;
  if (amount >= 10000) return false;
  return true;
}

function verifyKyc(context: PipelineContext): boolean {
  return context.transaction.metadata['kycVerified'] === true;
}

function checkSanctions(context: PipelineContext): boolean {
  const sanctionedCountries = ['KP', 'IR', 'SY', 'CU'];
  const { originCountry, destinationCountry } = context.transaction;
  return !sanctionedCountries.includes(originCountry) && !sanctionedCountries.includes(destinationCountry);
}

function screenPep(context: PipelineContext): boolean {
  return context.transaction.metadata['pepScreened'] === true;
}

export function createComplianceActor(context: PipelineContext): Promise<ComplianceCheck> {
  const check: ComplianceCheck = {
    amlPassed: checkAml(context),
    kycVerified: verifyKyc(context),
    sanctionsClear: checkSanctions(context),
    pepScreening: screenPep(context),
    level: determineComplianceLevel(context.transaction.amount as number),
    timestamp: new Date(),
  };

  return Promise.resolve(check);
}
