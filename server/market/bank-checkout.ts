import { encodeFunctionData, erc20Abi, keccak256, parseEventLogs, stringToHex, type Hex } from 'viem';
import { sepoliaContext, sepoliaReadContext } from '../integrations/signing/sepolia';
import { ProviderFailure } from '../integrations/provider';
import { checkoutAbi, marketChainId } from './bank-abi';
import { exactTownAmount, receiptFrom, tokenApproval, walletAddress, walletCall } from './bank-chain';
import { loadMarketDeployment } from './bank-config';
import type { CheckoutInput, TownDeployment } from './bank-types';

function orderData(input: CheckoutInput, market: TownDeployment) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(input.orderId) || !Number.isSafeInteger(input.expiresAt) || input.expiresAt < 1_000
    || (input.currency !== 'wind' && input.currency !== 'glass')) throw new ProviderFailure('The checkout offer is invalid.', 'denied');
  const buyer = walletAddress(input.buyer), seller = walletAddress(input.seller);
  if (buyer === seller) throw new ProviderFailure('A buyer needs a different wallet from the seller.', 'denied');
  return {
    orderId: keccak256(stringToHex(input.orderId)), buyer, seller, token: market.tokens[input.currency],
    amount: exactTownAmount(input.amount), deadline: BigInt(Math.floor(input.expiresAt / 1_000)),
  };
}

const offerFields = {
  Offer: [
    { name: 'orderId', type: 'bytes32' },
    { name: 'buyer', type: 'address' },
    { name: 'seller', type: 'address' },
    { name: 'token', type: 'address' },
    { name: 'amount', type: 'uint256' },
    { name: 'deadline', type: 'uint64' },
  ],
} as const;

export async function checkoutOffer(input: CheckoutInput) {
  if (input.expiresAt <= Date.now() || input.expiresAt > Date.now() + 15 * 60_000) {
    throw new ProviderFailure('Request a new signed merchant offer.', 'denied');
  }
  const market = loadMarketDeployment();
  const message = orderData(input, market);
  const { publicClient, account } = await sepoliaContext(process.env.MARKET_OFFER_KEY ? 'MARKET_OFFER_KEY' : 'WALLET_SECRET');
  if (account.address !== market.checkoutIssuer) throw new ProviderFailure('The market cannot sign its seller offer.');
  const allowance = await publicClient.readContract({ address: message.token, abi: erc20Abi, functionName: 'allowance',
    args: [message.buyer, market.checkout] });
  const signature = await account.signTypedData({
    domain: { name: 'Mukaeb Caravan Exchange', version: '1', chainId: marketChainId, verifyingContract: market.checkout },
    types: offerFields, primaryType: 'Offer', message,
  });
  const transactions = allowance >= message.amount ? [] :
    [tokenApproval(message.token, market.checkout, message.amount, 'Approve exact purchase')];
  transactions.push(walletCall(market.checkout, encodeFunctionData({
    abi: checkoutAbi, functionName: 'buy', args: [message, signature],
  }), 'Pay the merchant'));
  return { transactions };
}

export async function verifyCheckout(input: CheckoutInput, hash: Hex) {
  const market = loadMarketDeployment();
  const message = orderData(input, market);
  const { publicClient } = await sepoliaReadContext();
  const { receipt, url } = await receiptFrom(publicClient, hash, message.buyer, market.checkout);
  const sale = parseEventLogs({ abi: checkoutAbi, eventName: 'Sale', logs: receipt.logs, strict: true })
    .find(({ address, args }) => address.toLowerCase() === market.checkout.toLowerCase()
      && args.orderId === message.orderId && args.buyer === message.buyer && args.seller === message.seller
      && args.token === message.token && args.amount === message.amount);
  const payment = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs, strict: true })
    .find(({ address, args }) => address.toLowerCase() === message.token.toLowerCase()
      && args.from === message.buyer && args.to === message.seller && args.value === message.amount);
  if (!sale || !payment) throw new ProviderFailure('The receipt does not settle this exact shop offer.', 'denied');
  return { hash, url, blockNumber: receipt.blockNumber };
}

export async function checkoutStatus(input: CheckoutInput) {
  const market = loadMarketDeployment();
  const message = orderData(input, market);
  const { publicClient } = await sepoliaReadContext();
  const block = await publicClient.getBlock({ blockTag: 'latest' });
  const paid = await publicClient.readContract({ address: market.checkout, abi: checkoutAbi, functionName: 'paid',
    args: [message.orderId], blockNumber: block.number });
  const status: { paid: boolean; pastDeadline: boolean; hash?: Hex } = { paid, pastDeadline: false };
  if (paid) {
    try {
      const fromBlock = block.number > 2000n ? block.number - 2000n : 0n;
      const sales = await publicClient.getContractEvents({
        address: market.checkout, abi: checkoutAbi, eventName: 'Sale', strict: true,
        args: { orderId: message.orderId, buyer: message.buyer, seller: message.seller }, fromBlock, toBlock: block.number,
      });
      const sale = sales.find(({ args }) => args.token === message.token && args.amount === message.amount);
      if (sale?.transactionHash) status.hash = sale.transactionHash;
    } catch { /* An unavailable historical log never releases confirmed stock. */ }
  } else if (block.timestamp > message.deadline) {
    const safe = await publicClient.getBlock({ blockTag: 'safe' });
    if (safe.timestamp > message.deadline) {
      const paidOnSafeChain = await publicClient.readContract({
        address: market.checkout, abi: checkoutAbi, functionName: 'paid', args: [message.orderId], blockNumber: safe.number,
      });
      status.paid = paidOnSafeChain;
      status.pastDeadline = !paidOnSafeChain;
    }
  }
  return status;
}
