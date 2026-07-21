export type TransactionAmount = number & { readonly __brand: 'TransactionAmount' };
export type RiskScore = number & { readonly __brand: 'RiskScore' };
export type ComplianceLevel = 'STANDARD' | 'ENHANCED' | 'MAXIMUM';

export interface Transaction {
  readonly id: string;
  readonly amount: TransactionAmount;
  readonly currency: string;
  readonly originCountry: string;
  readonly destinationCountry: string;
  readonly timestamp: Date;
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface RiskAssessment {
  readonly score: RiskScore;
  readonly factors: readonly RiskFactor[];
  readonly timestamp: Date;
}

export interface RiskFactor {
  readonly type: 'AMOUNT' | 'COUNTRY' | 'FREQUENCY' | 'PATTERN' | 'SANCTIONS';
  readonly weight: number;
  readonly description: string;
}

export interface ComplianceCheck {
  readonly amlPassed: boolean;
  readonly kycVerified: boolean;
  readonly sanctionsClear: boolean;
  readonly pepScreening: boolean;
  readonly level: ComplianceLevel;
  readonly timestamp: Date;
}

export interface AuditEntry {
  readonly timestamp: Date;
  readonly state: string;
  readonly event: string;
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface ApprovalDecision {
  readonly approved: boolean;
  readonly approver?: string;
  readonly reason?: string;
  readonly timestamp: Date;
}
