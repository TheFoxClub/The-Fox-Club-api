import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Keypair, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js';
import { Job } from 'bullmq';
import close from 'src/utils/close';
import * as bs58 from 'bs58';
import { metaplex } from 'src/utils/metaplex';
import { connection } from 'src/utils/connection';
import { confirmTransaction } from 'src/utils/confirmTransaction';
import { AuctionRepository } from './auction.repository';
import { RaffleEntryRepository } from 'src/raffle-entry/raffle-entry.repository';
import { SENDER_AUCTION_QUEUE } from 'src/constants';

// Imports para fluxo de NFT Comprimido
import {
  PROGRAM_ID as BUBBLEGUM_PROGRAM_ID,
  createTransferInstruction,
} from "@metaplex-foundation/mpl-bubblegum";
import { WrapperConnection } from 'src/utils/WrapperConnection';
import {
  SPL_ACCOUNT_COMPRESSION_PROGRAM_ID,
  SPL_NOOP_PROGRAM_ID,
  ConcurrentMerkleTreeAccount,
} from "@solana/spl-account-compression";

@Processor(SENDER_AUCTION_QUEUE)
export class SenderConsumer extends WorkerHost {
  private readonly logger = new Logger(SenderConsumer.name);

  constructor(
    private auctionRepository: AuctionRepository,
  ) {
    super();
  }

  async process(job: Job<unknown | any>, done: any) {
    try {
      this.logger.log(`Sender message: ${job.id}`);

      // Recupera a raffle pelo id enviado no job
      const raffleId = job.data.raffleId;
      const raffle = await this.auctionRepository.get({
        where: { id: raffleId },
      });

      // Se já houver um vencedor, finaliza o job
      if (raffle.highestBidder) {
        done();
        return;
      }

      // Recupera as entradas da raffle e determina o vencedor
      // const entries = await this.raffleEntryRepository.getAll({
      //   where: { raffleId: raffle.id },
      // });

      // let totalTickets = 0;
      // const raffleEntriesWallets = entries.map((entry) => {
      //   totalTickets += entry.purchasedTickets;
      //   return { pubkey: entry.wallet, amount: entry.purchasedTickets };
      // });

      // if (entries.length === 0) {
      //   raffle.winner = raffle.creator;
      // } else {
      //   const maxWinners = 1;
      //   const winners = close(totalTickets, maxWinners, raffleEntriesWallets);
      //   raffle.winner = winners[0];
      // }

      // // Configura o keypair usando a chave privada armazenada no .env
      // const keypair = Keypair.fromSecretKey(bs58.default.decode(process.env.PK as string));
      // const mintPubKey = new PublicKey(raffle.mint);
      // let transaction: Transaction;

      // // Fluxo condicional baseado no tipo de NFT
      // if (raffle.nftType === 'Compressed NFT') {
      //   // ----- Fluxo para Compressed NFT -----
      //   const connectionWrapped = new WrapperConnection('https://mainnet.helius-rpc.com/?api-key=90613f30-b108-43b6-a7df-7cfb47118557');
      //   const asset = await connectionWrapped.getAsset(mintPubKey);
      //   const assetProof = await connectionWrapped.getAssetProof(mintPubKey);

      //   const treeAddress = new PublicKey(asset.compression.tree);
      //   const treeAccount = await ConcurrentMerkleTreeAccount.fromAccountAddress(connectionWrapped, treeAddress);
      //   const treeAuthority = treeAccount.getAuthority();

      //   const leafOwner = new PublicKey(asset.ownership.owner);
      //   const leafDelegate = asset.ownership.delegate ? new PublicKey(asset.ownership.delegate) : leafOwner;
      //   // Para a transferência, o novo dono será o keypair definido (pode ser ajustado conforme sua lógica)
      //   const newLeafOwner = keypair.publicKey;

      //   const canopyDepth = treeAccount.getCanopyDepth();
      //   const proofPath: { pubkey: PublicKey; isSigner: boolean; isWritable: boolean }[] = assetProof.proof
      //     .map((node: string) => ({
      //       pubkey: new PublicKey(node),
      //       isSigner: false,
      //       isWritable: false,
      //     }))
      //     .slice(0, assetProof.proof.length - (canopyDepth || 0));

      //   const transferIx: TransactionInstruction = createTransferInstruction(
      //     {
      //       merkleTree: treeAddress,
      //       treeAuthority,
      //       leafOwner,
      //       leafDelegate,
      //       newLeafOwner,
      //       logWrapper: SPL_NOOP_PROGRAM_ID,
      //       compressionProgram: SPL_ACCOUNT_COMPRESSION_PROGRAM_ID,
      //       anchorRemainingAccounts: proofPath,
      //     },
      //     {
      //       root: [...new PublicKey(assetProof.root.trim()).toBytes()],
      //       dataHash: [...new PublicKey(asset.compression.data_hash.trim()).toBytes()],
      //       creatorHash: [...new PublicKey(asset.compression.creator_hash.trim()).toBytes()],
      //       nonce: asset.compression.leaf_id,
      //       index: asset.compression.leaf_id,
      //     },
      //     BUBBLEGUM_PROGRAM_ID
      //   );

      //   transaction = new Transaction().add(transferIx);
      //   transaction.feePayer = keypair.publicKey;
      //   transaction.recentBlockhash = (await connection.getLatestBlockhash('finalized')).blockhash;
      // } else if (raffle.nftType === 'NFT' || raffle.nftType === 'Programmable NFT') {
      //   // ----- Fluxo para NFT / Programmable NFT utilizando Metaplex -----
      //   const nft = await metaplex.nfts().findByMint({ mintAddress: mintPubKey });
      //   const tokenStandard = nft.tokenStandard;
      //   const ruleSet = nft.programmableConfig?.ruleSet;

      //   const transferTransactionBuilder = await metaplex.nfts().builders().transfer({
      //     nftOrSft: {
      //       address: mintPubKey,
      //       tokenStandard,
      //     },
      //     authorizationDetails: ruleSet ? { rules: ruleSet } : undefined,
      //     fromOwner: keypair.publicKey,
      //     toOwner: new PublicKey(raffle.winner),
      //   }).getInstructions()[0];

      //   // Ajusta as chaves conforme necessário
      //   transferTransactionBuilder.keys[9].pubkey = keypair.publicKey;
      //   transferTransactionBuilder.keys[10].pubkey = keypair.publicKey;

      //   transaction = new Transaction().add(transferTransactionBuilder);
      //   transaction.feePayer = keypair.publicKey;
      //   transaction.recentBlockhash = (await connection.getLatestBlockhash('finalized')).blockhash;
      // } else {
      //   // Caso seja necessário implementar outro fluxo (por exemplo, utilizando UMI)
      //   throw new Error(`Unhandled nftType: ${raffle.nftType}`);
      // }

      // // Assina e envia a transação
      // transaction.partialSign(keypair);
      // const rawTransaction = transaction.serialize();
      // const txSig = await connection.sendRawTransaction(rawTransaction);
      // console.log(txSig)
      // const confirmed = await confirmTransaction({ tx: txSig, connection });

      // if (!confirmed) {
      //   done(new Error('Job failed'));
      //   return;
      // }

      // // Atualiza a raffle com a transação do vencedor
      // raffle.winnerTx = txSig;
      // const { id, ...raw } = raffle;
      // await this.raffleRepository.update({
      //   where: { id },
      //   data: raw,
      // });

      done();
    } catch (error) {
      this.logger.error(`Error processing job: ${error}`);
      done(error as Error);
    }
  }
}
