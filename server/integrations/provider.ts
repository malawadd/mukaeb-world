import type { Operation, OperationRequest, OperationResult, ProviderStatus, Receipt } from '../../src/integrations/contracts';

export type SurveyChoice = 'full' | 'cheap' | 'defer';
export type Recommendation = { choice?: SurveyChoice; text?: string };

export interface ProviderContext {
  previous(id: string): Operation | undefined;
  step(key: string, run: () => Promise<Receipt>): Promise<Receipt>;
  stepState(key: string): { inflight: boolean; receipt?: Receipt } | undefined;
  reconcileStep(key: string, receipt: Receipt): void;
  recommend(input: { budget: number; cost: number }): Promise<Recommendation>;
}

export interface Provider {
  status(): ProviderStatus;
  run(request: OperationRequest, context: ProviderContext): Promise<OperationResult>;
}

export class OperationPending extends Error {}

export class ProviderFailure extends Error {
  constructor(message: string, readonly status: 'blocked' | 'denied' | 'failed' = 'blocked') { super(message); }
}
