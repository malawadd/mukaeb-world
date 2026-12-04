export const stationIds = ['ens', 'hedera', 'uniswap', 'tachi', 'bloxchain'] as const;
export type StationId = typeof stationIds[number];
export type IntegrationMode = 'fixture' | 'testnet';

export type StationActions = {
  ens: { resolve: { seal: 'storm' | 'supply' }; provision: Record<string, never> };
  hedera: { assess: { budget: number; cost: number }; settle: { assessmentId: string } };
  uniswap: { quote: { offer: number }; swap: { quoteId: string } };
  tachi: {
    fund: { route: 'sheltered' | 'shortcut' };
    deliver: { jobId: string; seals: ('ridge' | 'well')[] };
    refund: { jobId: string };
    provision: Record<string, never>;
  };
  bloxchain: { reject: Record<string, never>; open: { denialId: string }; provision: Record<string, never> };
};

export type OperationRequest = {
  [S in StationId]: { id: string; mode: IntegrationMode; station: S } & (
    | { [A in keyof StationActions[S]]: { action: A; input: StationActions[S][A] } }[keyof StationActions[S]]
    | { action: 'narrate'; input: { beat: 'greeting' | 'result' } }
  );
}[StationId];

export type Receipt = { kind: 'simulation' | 'transaction' | 'read'; reference: string; url?: string };
export type OperationStatus = 'running' | 'ready' | 'confirmed' | 'denied' | 'blocked' | 'failed' | 'pending';
export type OperationResult = {
  status: Exclude<OperationStatus, 'running'>;
  message: string;
  data?: Record<string, string | number | boolean | null>;
  receipts?: Receipt[];
};
export type Operation = OperationRequest & Omit<OperationResult, 'status' | 'receipts'> & {
  status: OperationStatus;
  receipts: Receipt[];
};
export type ProviderStatus = { testnet: boolean; network: string; reason?: string };
export type LabStatus = { enabled: boolean; providers: Record<StationId, ProviderStatus> };
