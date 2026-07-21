# XState Financial Approval Pipeline

> Formal verification for banking compliance — máquina de estados para aprovações financeiras com verificação formal.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue.svg)](https://www.typescriptlang.org/)
[![XState](https://img.shields.io/badge/XState-5.18-purple.svg)](https://xstate.js.org/)
[![Vitest](https://img.shields.io/badge/Vitest-2.1-green.svg)](https://vitest.dev/)

---

## 🇧🇷 Português

### O que é?

O **XState Financial Approval Pipeline** é uma máquina de estados formal construída com [XState v5](https://xstate.js.org/) para orquestrar aprovações financeiras em conformidade com regulamentações bancárias (Basileia III/IV, AML, KYC).

### Por que?

Fluxos booleanos (`if/else`) em aprovações financeiras causam:
- **Fraudes** por estados inválidos acessíveis
- **Multas milionárias** por não conformidade regulatória
- **Auditorias falhadas** por ausência de trilha de auditoria

Uma **máquina de estados formal** prova a ausência de estados inválidos por construção.

### Arquitetura

```
┌─────────────────────────────────────────────────────────┐
│                    XState Orchestrator                    │
├─────────────────────────────────────────────────────────┤
│  States: Q = {idle, pending, riskCheck, complianceReview,│
│               approval, approved, rejected, escalated,   │
│               suspended, paid, failed, cancelled}        │
│                                                         │
│  Actors: Distribuídos (risk + compliance)                │
│  Context: Imutável (auditável, serializável)            │
│  Guards: Matemáticos (regras de risco como predicados)  │
│  History: Persistido (compliance obrigatório)           │
└─────────────────────────────────────────────────────────┘
```

### Estados

| Estado | Descrição |
|--------|-----------|
| `idle` | Aguardando submissão de transação |
| `pending` | Transação recebida, aguardando processamento |
| `riskCheck` | Avaliação de risco em andamento |
| `complianceReview` | Verificação AML/KYC/Sanções |
| `approval` | Aguardando decisão de aprovação |
| `approved` | Transação aprovada (estado final) |
| `rejected` | Transação rejeitada (estado final) |
| `escalated` | Escalado para revisão manual |
| `suspended` | Transação suspensa por investigação |
| `paid` | Pagamento processado (estado final) |
| `failed` | Falha no processamento (estado final) |
| `cancelled` | Transação cancelada (estado final) |

### Guards (Predicados Matemáticos)

| Guard | Lógica |
|-------|--------|
| `canApprove` | `compliance ✅ ∧ ¬criticalRisk ∧ ¬sanctionedCountry` |
| `mustEscalate` | `highRisk ∨ highValue ∨ ¬complianceComplete` |
| `isHighRisk` | `riskScore ≥ 70` |
| `isCriticalRisk` | `riskScore ≥ 90` |
| `canRetry` | `retryCount < maxRetries` |

### Propriedades Verificadas

```typescript
// Todo aprovado tem compliance
APPROVED_IMPLIES_COMPLIANCE: □(Approved → ComplianceCheck ≠ null)

// Todo aprovado tem risk assessment
APPROVED_IMPLIES_RISK_CHECKED: □(Approved → RiskAssessment ≠ null)

// Suspensão requer escalação prévia
NO_DIRECT_TO_SUSPENDED: □(Suspended → ◇Escalate)

// Trilha de auditoria nunca vazia
AUDIT_TRAIL_NON_EMPTY: □(Initialized → AuditTrail.length > 0)

// Retries limitados
RETRY_COUNT_BOUNDED: □(retryCount ≤ maxRetries)

// Escalação limitada
ESCALATION_LEVEL_BOUNDED: □(escalationLevel ∈ [0, 5])
```

### Instalação

```bash
cd xstate-financial-pipeline
npm install
```

### Uso

```typescript
import {
  createPipelineInterpreter,
  executeRiskCheck,
  executeComplianceCheck,
  approveTransaction,
} from '@xstate-financial/pipeline';

const transaction = {
  id: 'tx-001',
  amount: 5000,
  currency: 'USD',
  originCountry: 'US',
  destinationCountry: 'GB',
  timestamp: new Date(),
  metadata: { kycVerified: true, pepScreened: true },
};

const interpreter = createPipelineInterpreter(
  transaction,
  (state) => console.log('Estado:', state),
  (state, status) => console.log('Concluído:', status)
);

// Executar pipeline
await executeRiskCheck(interpreter);
await executeComplianceCheck(interpreter);
approveTransaction(interpreter, 'analyst-001', 'Aprovado');
```

### Testes

```bash
npm test              # Executa todos os testes
npm run test:watch    # Modo watch
npm run typecheck     # Verificação de tipos
npm run model-check   # Verificação formal
```

### Monetização

| Tier | Preço | Inclui |
|------|-------|--------|
| **Community** | Gratuito | Código fonte, MIT license |
| **Enterprise** | Sob consulta | SLA de auditoria, suporte 24/7, customizações |
| **Sponsor** | $50/mês | Prioridade em features, consulting mensal |

---

## 🇺🇸 English

### What is it?

The **XState Financial Approval Pipeline** is a formal state machine built with [XState v5](https://xstate.js.org/) for orchestrating financial approvals compliant with banking regulations (Basel III/IV, AML, KYC).

### Why?

Boolean flows (`if/else`) in financial approvals cause:
- **Fraud** via accessible invalid states
- **Million-dollar fines** for regulatory non-compliance
- **Failed audits** due to missing audit trails

A **formal state machine** proves the absence of invalid states by construction.

### Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    XState Orchestrator                    │
├─────────────────────────────────────────────────────────┤
│  States: Q = {idle, pending, riskCheck, complianceReview,│
│               approval, approved, rejected, escalated,   │
│               suspended, paid, failed, cancelled}        │
│                                                         │
│  Actors: Distributed (risk + compliance)                 │
│  Context: Immutable (auditable, serializable)           │
│  Guards: Mathematical (risk rules as predicates)        │
│  History: Persisted (mandatory compliance)              │
└─────────────────────────────────────────────────────────┘
```

### States

| State | Description |
|-------|-------------|
| `idle` | Waiting for transaction submission |
| `pending` | Transaction received, awaiting processing |
| `riskCheck` | Risk assessment in progress |
| `complianceReview` | AML/KYC/Sanctions verification |
| `approval` | Awaiting approval decision |
| `approved` | Transaction approved (final state) |
| `rejected` | Transaction rejected (final state) |
| `escalated` | Escalated for manual review |
| `suspended` | Transaction suspended for investigation |
| `paid` | Payment processed (final state) |
| `failed` | Processing failed (final state) |
| `cancelled` | Transaction cancelled (final state) |

### Guards (Mathematical Predicates)

| Guard | Logic |
|-------|-------|
| `canApprove` | `compliance ✅ ∧ ¬criticalRisk ∧ ¬sanctionedCountry` |
| `mustEscalate` | `highRisk ∨ highValue ∨ ¬complianceComplete` |
| `isHighRisk` | `riskScore ≥ 70` |
| `isCriticalRisk` | `riskScore ≥ 90` |
| `canRetry` | `retryCount < maxRetries` |

### Verified Properties

```typescript
// Every approved transaction must have compliance
APPROVED_IMPLIES_COMPLIANCE: □(Approved → ComplianceCheck ≠ null)

// Every approved transaction must have risk assessment
APPROVED_IMPLIES_RISK_CHECKED: □(Approved → RiskAssessment ≠ null)

// Suspension requires prior escalation
NO_DIRECT_TO_SUSPENDED: □(Suspended → ◇Escalate)

// Audit trail is never empty after initialization
AUDIT_TRAIL_NON_EMPTY: □(Initialized → AuditTrail.length > 0)

// Retries are bounded
RETRY_COUNT_BOUNDED: □(retryCount ≤ maxRetries)

// Escalation is bounded
ESCALATION_LEVEL_BOUNDED: □(escalationLevel ∈ [0, 5])
```

### Installation

```bash
cd xstate-financial-pipeline
npm install
```

### Usage

```typescript
import {
  createPipelineInterpreter,
  executeRiskCheck,
  executeComplianceCheck,
  approveTransaction,
} from '@xstate-financial/pipeline';

const transaction = {
  id: 'tx-001',
  amount: 5000,
  currency: 'USD',
  originCountry: 'US',
  destinationCountry: 'GB',
  timestamp: new Date(),
  metadata: { kycVerified: true, pepScreened: true },
};

const interpreter = createPipelineInterpreter(
  transaction,
  (state) => console.log('State:', state),
  (state, status) => console.log('Completed:', status)
);

// Execute pipeline
await executeRiskCheck(interpreter);
await executeComplianceCheck(interpreter);
approveTransaction(interpreter, 'analyst-001', 'Approved');
```

### Tests

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run typecheck     # Type checking
npm run model-check   # Formal verification
```

### Monetization

| Tier | Price | Includes |
|------|-------|----------|
| **Community** | Free | Source code, MIT license |
| **Enterprise** | Contact | Audit SLA, 24/7 support, customizations |
| **Sponsor** | $50/mo | Feature priority, monthly consulting |

---

## Licença / License

MIT License — use livre em projetos open-source e comerciais.

MIT License — free to use in open-source and commercial projects.
