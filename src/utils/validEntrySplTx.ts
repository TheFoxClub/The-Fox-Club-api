import {
  TokenAccountNotFoundError,
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  getAccount,
  getAssociatedTokenAddressSync,
  getMint,
} from '@solana/spl-token';
import { Connection, PublicKey, TransactionInstruction } from '@solana/web3.js';
import { isEqual } from 'lodash';

const getOrCreateAssociatedTokenAccount = async (
  connection: Connection,
  mintAddress: PublicKey,
  owner: PublicKey,
  payer: PublicKey,
): Promise<{ address: PublicKey; instruction?: TransactionInstruction }> => {
  let instruction;
  const address = getAssociatedTokenAddressSync(mintAddress, owner, true);

  try {
    await getAccount(connection, address);
  } catch (err) {
    if (err instanceof TokenAccountNotFoundError) {
      instruction = createAssociatedTokenAccountInstruction(
        payer,
        address,
        owner,
        mintAddress,
      );
    } else {
      throw err;
    }
  }

  return { address, instruction };
};

export default async function verifyEntrySplTx(
  connection: Connection,
  sender: string,
  creator: string,
  clientInstructions: any,
  mint: string,
  amount: number,
  price: number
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

  const instruction3 = new TransactionInstruction({
    keys: [],
    programId: new PublicKey('ComputeBudget111111111111111111111111111111'),
    data: Buffer.from([0x02, 0x40, 0x0d, 0x35, 0x03, 0x00]),
  });

  instructions.push(instruction1);

  const senderPublicKey = new PublicKey(sender);
  const receiverPublicKey = new PublicKey(creator);

  const mintInfo = await getMint(connection, new PublicKey(mint));

  const fromTokenAccount = await getOrCreateAssociatedTokenAccount(
    connection,
    new PublicKey(mint),
    senderPublicKey,
    senderPublicKey,
  );

  const toTokenAccount = await getOrCreateAssociatedTokenAccount(
    connection,
    new PublicKey(mint),
    receiverPublicKey,
    senderPublicKey,
  );

  if (toTokenAccount.instruction) {
    instructions.push(instruction2);
    instructions.push(toTokenAccount.instruction);
  } else {
    instructions.push(instruction3);
  }

  instructions.push(
    createTransferInstruction(
      fromTokenAccount.address,
      toTokenAccount.address,
      senderPublicKey,
      amount * price * Math.pow(10, mintInfo.decimals),
    ),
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