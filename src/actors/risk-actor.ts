import type { PipelineContext } from '../types/context.js';
import type { RiskAssessment, RiskFactor, RiskScore } from '../types/index.js';

function calculateRiskScore(factors: RiskFactor[]): RiskScore {
  const totalWeight = factors.reduce((sum, f) => sum + f.weight, 0);
  const normalizedScore = Math.min(totalWeight / factors.length, 100);
  return normalizedScore as RiskScore;
}

function assessAmountRisk(amount: number): RiskFactor {
  if (amount >= 100000) return { type: 'AMOUNT', weight: 30, description: 'Very high value transaction' };
  if (amount >= 10000) return { type: 'AMOUNT', weight: 20, description: 'High value transaction' };
  if (amount >= 1000) return { type: 'AMOUNT', weight: 10, description: 'Medium value transaction' };
  return { type: 'AMOUNT', weight: 5, description: 'Low value transaction' };
}

function assessCountryRisk(origin: string, destination: string): RiskFactor {
  const highRiskCountries = ['KP', 'IR', 'SY', 'CU', 'RU', 'CN'];
  const isHighRisk = highRiskCountries.includes(origin) || highRiskCountries.includes(destination);
  return {
    type: 'COUNTRY',
    weight: isHighRisk ? 25 : 5,
    description: isHighRisk ? 'High-risk jurisdiction' : 'Standard jurisdiction',
  };
}

export function createRiskActor(context: PipelineContext): Promise<RiskAssessment> {
  const factors: RiskFactor[] = [
    assessAmountRisk(context.transaction.amount as number),
    assessCountryRisk(context.transaction.originCountry, context.transaction.destinationCountry),
    { type: 'FREQUENCY', weight: 10, description: 'Frequency analysis pending' },
    { type: 'PATTERN', weight: 10, description: 'Pattern analysis pending' },
  ];

  const score = calculateRiskScore(factors);

  const assessment: RiskAssessment = {
    score,
    factors,
    timestamp: new Date(),
  };

  return Promise.resolve(assessment);
}
