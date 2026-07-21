import { interpret, type ActorRefFrom } from 'xstate';
import { financialPipelineMachine } from '../machine/pipeline-machine.js';
import type { Transaction } from '../types/index.js';
import { createRiskActor } from '../actors/risk-actor.js';
import { createComplianceActor } from '../actors/compliance-actor.js';

export type PipelineInterpreter = ActorRefFrom<typeof financialPipelineMachine>;

export function createPipelineInterpreter(
  transaction: Transaction,
  onStateChange?: (state: unknown) => void,
  onCompletion?: (state: unknown, status: 'approved' | 'rejected' | 'failed' | 'cancelled') => void
): PipelineInterpreter {
  const machine = financialPipelineMachine;
  
  const actor = interpret(machine).start();
  
  actor.subscribe({
    next: (state) => {
      onStateChange?.(state);
      
      if (state.matches('approved')) {
        onCompletion?.(state, 'approved');
      } else if (state.matches('rejected')) {
        onCompletion?.(state, 'rejected');
      } else if (state.matches('failed')) {
        onCompletion?.(state, 'failed');
      } else if (state.matches('cancelled')) {
        onCompletion?.(state, 'cancelled');
      }
    },
  });

  actor.send({ type: 'SUBMIT', transaction });

  return actor;
}

export async function executeRiskCheck(interpreter: PipelineInterpreter): Promise<void> {
  const snapshot = interpreter.getSnapshot();
  const assessment = await createRiskActor(snapshot.context);
  interpreter.send({ type: 'RISK_CHECK_COMPLETE', assessment });
}

export async function executeComplianceCheck(interpreter: PipelineInterpreter): Promise<void> {
  const snapshot = interpreter.getSnapshot();
  const check = await createComplianceActor(snapshot.context);
  interpreter.send({ type: 'COMPLIANCE_COMPLETE', check });
}

export function approveTransaction(
  interpreter: PipelineInterpreter,
  approver: string,
  reason?: string
): void {
  interpreter.send({
    type: 'APPROVE',
    decision: {
      approved: true,
      approver,
      reason,
      timestamp: new Date(),
    },
  });
}

export function rejectTransaction(
  interpreter: PipelineInterpreter,
  approver: string,
  reason?: string
): void {
  interpreter.send({
    type: 'REJECT',
    decision: {
      approved: false,
      approver,
      reason,
      timestamp: new Date(),
    },
  });
}

export function escalateTransaction(
  interpreter: PipelineInterpreter,
  reason: string
): void {
  interpreter.send({ type: 'ESCALATE', reason });
}

export function suspendTransaction(
  interpreter: PipelineInterpreter,
  reason: string
): void {
  interpreter.send({ type: 'SUSPEND', reason });
}

export function resumeTransaction(interpreter: PipelineInterpreter): void {
  interpreter.send({ type: 'RESUME' });
}

export function cancelTransaction(interpreter: PipelineInterpreter): void {
  interpreter.send({ type: 'CANCEL' });
}
