import {
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
} from '@solana/web3.js';
import { isEqual } from 'lodash';

export default async function validEntryTx(
  publicKey: string,
  clientInstructions: any,
  amount: number,
  price: number,
  creator: string,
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
    data: Buffer.from([0x02, 0x40, 0x0d, 0x03, 0x00]),
  });

  instructions.push(instruction1);
  instructions.push(instruction2);

  const senderPublicKey = new PublicKey(publicKey);
  const creatorPublicKey = new PublicKey(creator);
  const plaguePublicKey = new PublicKey(
    'AqLumXZknh1RGaaP4TPHCwqQY1xqbrQnLXzmDCnn2Pep',
  );

  instructions.push(
    SystemProgram.transfer({
      fromPubkey: senderPublicKey,
      toPubkey: creatorPublicKey,
      lamports: Math.floor(amount * price * LAMPORTS_PER_SOL * 0.95),
    }),
  );

  instructions.push(
    SystemProgram.transfer({
      fromPubkey: senderPublicKey,
      toPubkey: plaguePublicKey,
      lamports: Math.floor(amount * price * LAMPORTS_PER_SOL * 0.05),
    }),
  );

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
