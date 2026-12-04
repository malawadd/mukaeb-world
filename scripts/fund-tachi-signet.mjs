import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { bech32m } from '@scure/base';
import { schnorr, secp256k1 } from '@noble/curves/secp256k1.js';
import { TachiClient, evmAddressFromPubKey } from '@tachibtc/tachi-sdk-ts';
import {
  broadcastTachiTx, buildTachiTxLedgerTransfer, createVault, decodeTachiTxOnDaemon,
  getAccountNonce, getTachiTx, signTachiTx, summarizeTachiTxValue, tachiTxHash, verifyVaultP2tr, VtxoBroadcastError,
} from '@tachibtc/taurus-vault-core';

const baseUrl = 'https://rpc-signet.tachibtc.com';
const chain = 'tachi-signet-1';
const bitcoinSignetBlockOne = '00000086d6b2636cb2a392d45edc4ec544a10024d30141c9adf4bfd9de533b53';
const explorer = 'https://signet.tachibtcscan.com/tx/';
const bitcoinExplorer = 'https://mempool.space/signet/';
const client = new TachiClient({ baseUrl, timeoutMs: 8000 });
const credentials = new URL('../.integration-lab/funding-tachi.env', import.meta.url);
const journal = new URL('../.integration-lab/funding-tachi-transfer.json', import.meta.url);
const roleVariables = { payer: 'MUKAEB_TACHI_PAYER_KEY', verifier: 'MUKAEB_TACHI_VERIFIER_KEY' };
const idPattern = /^[a-f0-9]{64}$/i;
const verifierGasReserve = 1500n;
const payerGasReserve = 2500n;
const transferFee = 1n;

function cleanHex(value) {
  return String(value ?? '').replace(/^0x/i, '').toLowerCase();
}

async function initializeRoles() {
  await mkdir(new URL('.', credentials), { recursive: true });
  const courierKey = schnorr.utils.randomSecretKey();
  const courierPublicKey = Buffer.from(schnorr.getPublicKey(courierKey)).toString('hex');
  const entries = [
    ...Object.values(roleVariables).map((variable) => [variable, Buffer.from(schnorr.utils.randomSecretKey()).toString('hex')]),
    ['MUKAEB_TACHI_COURIER_ADDRESS', evmAddressFromPubKey(courierPublicKey)],
  ];
  try {
    await writeFile(credentials, entries.map(([name, value]) => `${name}=${value}\n`).join(''), { flag: 'wx', mode: 0o600 });
    return { state: 'created', file: '.integration-lab/funding-tachi.env' };
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    await loadRoles();
    return { state: 'existing roles', file: '.integration-lab/funding-tachi.env' };
  }
}

async function loadRoles() {
  const values = parseEnv(await readFile(credentials, 'utf8'));
  const roles = {};
  for (const [role, variable] of Object.entries(roleVariables)) {
    const keyHex = cleanHex(values[variable]);
    if (!idPattern.test(keyHex)) throw new Error(`Missing the dedicated ${role} key in the ignored funding file.`);
    const key = Buffer.from(keyHex, 'hex');
    const publicKey = Buffer.from(secp256k1.getPublicKey(key, true));
    const xOnly = Buffer.from(schnorr.getPublicKey(key));
    const pubKey = xOnly.toString('hex');
    const address = bech32m.encode('tb', [1, ...bech32m.toWords(xOnly)]);
    roles[role] = { publicKey, xOnly, pubKey, address, signSchnorr: (digest) => Buffer.from(schnorr.sign(digest, key)) };
  }
  if (roles.payer.pubKey === roles.verifier.pubKey) throw new Error('Use distinct Signet payer and verifier keys.');
  return roles;
}

async function verifySignet() {
  const [node, blockOne] = await Promise.all([
    client.getNodeInfo(),
    client.bitcoinRPC({ method: 'getblockhash', params: [1] }),
  ]);
  if (node.chain_id !== chain || blockOne.result !== bitcoinSignetBlockOne) {
    throw new Error('The endpoint did not prove it is Tachi on Bitcoin Signet.');
  }
  return node;
}

async function spendable(role) {
  const { pubkey, vtxos } = await client.getAddressVtxos(role.pubKey);
  if (cleanHex(pubkey) !== role.pubKey) throw new Error('The VTXO query returned a different owner.');
  return vtxos.filter((item) => item.spent === false && item.locked === false &&
      cleanHex(item.owner) === role.pubKey && idPattern.test(cleanHex(item.id)) &&
      Number.isSafeInteger(item.amount) && item.amount > 0)
    .sort((first, second) => second.amount - first.amount);
}

function balance(items) {
  return items.reduce((sum, item) => sum + BigInt(item.amount), 0n);
}

async function readJournal() {
  try { return JSON.parse(await readFile(journal, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

async function reconcile(reference) {
  const hash = cleanHex(reference);
  if (!idPattern.test(hash)) throw new Error('Pass a 32-byte transaction hash or keep the local broadcast journal.');
  const tx = await getTachiTx(hash, { baseUrl });
  const indexedHash = cleanHex(tx.txid || tx.hash);
  if (tx.found && indexedHash !== hash) throw new Error('The indexed transaction hash does not match the reference.');
  return { hash, state: tx.committed ? 'confirmed' : tx.state || 'pending', code: tx.code,
    height: tx.epoch, confirmed: tx.committed, explorer: explorer + hash };
}

async function fundVerifier({ payer, verifier }) {
  const existing = await readJournal();
  if (existing) {
    if (existing.chain !== chain || existing.from !== payer.pubKey || existing.to !== verifier.pubKey) {
      throw new Error('The funding journal belongs to another payer or verifier.');
    }
    return reconcile(existing.hash);
  }
  const [payerCoins, verifierCoins] = await Promise.all([spendable(payer), spendable(verifier)]);
  const amount = verifierGasReserve - balance(verifierCoins);
  if (amount <= 0n) return { state: 'already funded', verifierSpendableSats: balance(verifierCoins).toString() };
  const needed = amount + transferFee;
  if (balance(payerCoins) - needed < payerGasReserve) {
    throw new Error('Payer needs confirmed, unlocked Tachi Signet VTXOs for the verifier transfer and its own test gas.');
  }
  const selected = [];
  let inputTotal = 0n;
  for (const item of payerCoins.slice(0, 12)) {
    const id = cleanHex(item.id);
    const checked = await client.getVtxo(id);
    if (cleanHex(checked.id) !== id || cleanHex(checked.owner) !== payer.pubKey ||
        checked.spent !== false || checked.locked === true || checked.amount !== item.amount) {
      throw new Error('A selected input changed. Refresh the confirmed balances before signing.');
    }
    const valueSats = BigInt(checked.amount);
    selected.push({ vtxoId: Buffer.from(id, 'hex'), valueSats });
    inputTotal += valueSats;
    if (inputTotal >= needed) break;
  }
  if (inputTotal < needed) throw new Error('The verifier gas budget exceeds the twelve-input limit.');
  const nonce = await getAccountNonce(payer.xOnly, { baseUrl });
  const draft = buildTachiTxLedgerTransfer({
    senderXOnly: payer.xOnly, inputs: selected, to: verifier.xOnly,
    amountSats: amount, feeSats: transferFee, nonce,
  });
  const summary = summarizeTachiTxValue(draft, inputTotal);
  if (summary.burnedSats !== 0n || summary.feeSats !== transferFee ||
      summary.changeSats !== inputTotal - needed || summary.payments.length !== 1 ||
      !summary.payments[0].owner.equals(verifier.xOnly) || summary.payments[0].amount !== amount) {
    throw new Error('The proposed transfer failed the verifier payment and exact-change checks.');
  }
  const tx = await signTachiTx(draft, payer);
  const decoded = await decodeTachiTxOnDaemon(tx, { baseUrl });
  if (decoded.type !== 'transfer' || decoded.nonce !== nonce || decoded.feeSats !== transferFee ||
      decoded.vin.length !== selected.length ||
      decoded.vin.some((input, index) => cleanHex(input.vtxoId) !== selected[index].vtxoId.toString('hex')) ||
      decoded.vout.length !== draft.outputs.length ||
      decoded.vout.some((output, index) => cleanHex(output.owner) !== Buffer.from(draft.outputs[index].owner).toString('hex') ||
        output.amountSats !== draft.outputs[index].amount)) {
    throw new Error('The Signet daemon decoded unexpected transfer inputs, outputs, or fees.');
  }
  const hash = tachiTxHash(tx).toString('hex');
  const record = { chain, hash, from: payer.pubKey, to: verifier.pubKey,
    amountSats: amount.toString(), feeSats: transferFee.toString() };
  await writeFile(journal, JSON.stringify(record) + '\n', { flag: 'wx', mode: 0o600, flush: true });
  try {
    const result = await broadcastTachiTx(tx, { url: `${baseUrl}/tachi_txBroadcastSync` });
    if (cleanHex(result.tendermintTxHash) !== hash) throw new Error('Unexpected broadcast hash.');
  } catch (error) {
    if (error instanceof VtxoBroadcastError && Number.isInteger(error.tendermintCode) && error.tendermintCode > 0) {
      return { ...record, state: 'broadcast rejected', code: error.tendermintCode, explorer: explorer + hash };
    }
    return { ...record, state: 'submission uncertain', explorer: explorer + hash };
  }
  return reconcile(hash);
}

async function vaultAddress(payer) {
  const vault = await createVault({
    network: 'signet', userPubkey: payer.publicKey, validators: { endpoint: `${baseUrl}/tachi_validators` },
  });
  verifyVaultP2tr(vault.p2tr);
  if (!vault.userKey.xOnly.equals(payer.xOnly)) throw new Error('Vault owner did not match the dedicated payer.');
  return { chain, role: 'payer', vaultAddress: vault.p2tr.address, exitDelayBlocks: vault.p2tr.exitLeaf.csvBlocks };
}

async function getPublicJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`A Signet status lookup returned HTTP ${response.status}.`);
  return response.json();
}

async function depositStatus(txid, index = '0', node) {
  const hash = cleanHex(txid);
  const vout = Number(index);
  if (!idPattern.test(hash) || !/^\d+$/.test(index) || !Number.isSafeInteger(vout) || vout > 0xffffffff) {
    throw new Error('Pass a 32-byte Bitcoin transaction ID and an optional output index.');
  }
  const [daemon, bitcoin] = await Promise.all([
    getPublicJson(`${baseUrl}/tachi_depositStatus?txid=${hash}&vout=${vout}`),
    getPublicJson(`${bitcoinExplorer}api/tx/${hash}`),
  ]);
  if (!daemon || cleanHex(daemon.txid) !== hash || daemon.vout !== vout) {
    throw new Error('The Signet daemon did not return a matching deposit status.');
  }
  const output = bitcoin?.vout[vout];
  if (bitcoin && (bitcoin.txid !== hash || !output)) throw new Error('The Bitcoin Signet output does not match the request.');
  return { chain, txid: hash, vout, status: daemon.status, confirmations: daemon.confirmations,
    minimumConfirmations: daemon.min_confirmations, claimed: daemon.claimed, amountSats: daemon.amount_sat,
    fundsVault: daemon.funds_vault, bridgeSettlementActive: node.features?.find((feature) => feature.name === 'bridge_settlement')?.active,
    bitcoin: bitcoin ? { confirmed: bitcoin.status.confirmed, height: bitcoin.status.block_height,
      address: output.scriptpubkey_address, amountSats: output.value } : null,
    explorer: `${bitcoinExplorer}tx/${hash}` };
}

async function main() {
  const [command = 'status', reference, vout, ...unexpected] = process.argv.slice(2);
  const validCommands = ['init', 'status', 'vault-address', 'fund-verifier', 'reconcile', 'deposit-status'];
  const allowsReference = command === 'reconcile' || command === 'deposit-status';
  if (!validCommands.includes(command) || (reference && !allowsReference) || (vout && command !== 'deposit-status') || unexpected.length) {
    throw new Error('Use init, status, vault-address, fund-verifier, reconcile [txHash], or deposit-status <btcTxid> [vout].');
  }
  if (command === 'init') return initializeRoles();
  const node = await verifySignet();
  if (command === 'deposit-status') return depositStatus(reference, vout, node);
  if (command === 'reconcile') return reconcile(reference ?? (await readJournal())?.hash);
  const roles = await loadRoles();
  if (command === 'vault-address') return vaultAddress(roles.payer);
  if (command === 'fund-verifier') return fundVerifier(roles);
  const entries = await Promise.all(Object.entries(roles).map(async ([name, role]) => {
    const coins = await spendable(role);
    return [name, { address: role.address, pubKey: role.pubKey, spendableSats: balance(coins).toString(), vtxos: coins.length }];
  }));
  return { chain, height: node.latest_block_height, ...Object.fromEntries(entries) };
}

try {
  console.log(JSON.stringify(await main(), null, 2));
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Tachi Signet funding command failed.');
  process.exitCode = 1;
}
