import { Metaplex } from '@metaplex-foundation/js';
import { PublicKey, TransactionInstruction } from '@solana/web3.js';
import { isEqual } from 'lodash';

export default async function verifyTx(
  publicKey: string,
  metaplex: Metaplex,
  clientInstructions: any,
  mint: string,
) {
  const creationInstructionsIdxs: number[] = [];

  const instructions = [];

  const instruction1 = new TransactionInstruction({
    keys: [],
    programId: new PublicKey('ComputeBudget111111111111111111111111111111'),
    data: Buffer.from([0x03, 0xa0, 0x86, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00]),
  });

  const instruction2 = new TransactionInstruction({
    keys: [],
    programId: new PublicKey('ComputeBudget111111111111111111111111111111'),
    data: Buffer.from([0x02, 0x40, 0xd, 0x03, 0x00]),
  });

  instructions.push(instruction1);
  instructions.push(instruction2);
  const senderPublicKey = new PublicKey(publicKey);

  const receiverPublicKey = new PublicKey(process.env.ADMIN);

  const nft = await metaplex
    .nfts()
    .findByMint({ mintAddress: new PublicKey(mint) });

  const tokenStandard = nft.tokenStandard;
  const ruleSet = nft.programmableConfig?.ruleSet;

  const transferTransactionBuilder = await metaplex
    .nfts()
    .builders()
    .transfer({
      nftOrSft: {
        address: new PublicKey(mint),
        tokenStandard: tokenStandard,
      },
      authorizationDetails: ruleSet ? { rules: ruleSet } : undefined,
      fromOwner: senderPublicKey,
      toOwner: receiverPublicKey,
    })
    .getInstructions()[0];
  transferTransactionBuilder.keys[9].pubkey = new PublicKey(publicKey);
  transferTransactionBuilder.keys[10].pubkey = new PublicKey(publicKey);

  instructions.push(transferTransactionBuilder);

  creationInstructionsIdxs.push(instructions.length);

  const compareInstructions = (generated: any, client: any) => {
    console.log('generated', generated);
    console.log('client', client);
    for (const idx in client) {
      if (!creationInstructionsIdxs.includes(parseInt(idx))) {
        // console.log('is not creation', parseInt(idx));
        if (!isEqual(client[idx].data, generated[idx].data)) {
          // console.log('isnt equal');
          // console.log(
          //   'CLIENT TRANSACTION ',
          //   client[idx],
          //   'GENERATED TRANSACTION ',
          //   generated[idx],
          // );
          return false;
        } else {
          // console.log('is equal');
        }
      } else {
        // console.log('is creation');
      }
    }

    return true;
  };

  return compareInstructions(instructions, clientInstructions);
}
