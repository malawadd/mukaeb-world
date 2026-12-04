import type { OperationResult } from '../../../../src/integrations/contracts';
import type { Provider } from '../../provider';
import { ProviderFailure } from '../../provider';
import { amountTokens, configuredEscrow, fund, settle } from './escrow';
import { provision } from './provision';
import { signetRoles } from './signing';

const network = 'Bitcoin Signet · Tachi';
const missingConfig = 'Configure a funded Tachi Signet payer and verifier plus the courier’s test address.';

export const tachiProvider: Provider = {
  status() {
    try { signetRoles(); } catch { return { network, testnet: false, reason: missingConfig }; }
    if (!configuredEscrow()) return { network, testnet: true, reason: 'Provision the SurveyEscrow and test token before funding a survey.' };
    return { network, testnet: true };
  },

  async run(request, context): Promise<OperationResult> {
    if (request.station !== 'tachi' || request.mode !== 'testnet') throw new ProviderFailure('Tachi requires a Signet testnet operation.');
    const roles = signetRoles();
    if (request.action === 'provision') {
      if (configuredEscrow()) throw new ProviderFailure('The Tachi test token and escrow are already configured.', 'denied');
      const { token, escrow, receipts } = await provision(roles, context);
      return { status: 'confirmed', message: 'Tachi Signet confirmed deployment of the survey escrow and test token.', data: { token, escrow }, receipts };
    }
    if (request.action === 'fund') {
      const { receipts, data } = await fund(roles, context, request.id, request.input.route);
      return { status: 'confirmed', message: 'The survey test tokens are locked in the Tachi Signet escrow.', data, receipts };
    }
    if (request.action === 'deliver' || request.action === 'refund') {
      if (request.action === 'deliver' && !(request.input.seals.includes('ridge') && request.input.seals.includes('well'))) {
        return { status: 'denied', message: 'The survey needs both the ridge and well seals. The test payment stays locked.' };
      }
      const { jobId } = request.input;
      const receipt = await settle(roles, context, jobId, request.action);
      const message = request.action === 'deliver' ? 'Survey accepted. Tachi Signet released the test payment to the courier.'
        : 'The survey expired. Tachi Signet refunded the payer.';
      return { status: 'confirmed', message, data: { jobId, amount: amountTokens }, receipts: [receipt] };
    }
    throw new ProviderFailure('Choose an escrow action for the survey.', 'denied');
  },
};
