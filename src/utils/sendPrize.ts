import { Keypair, PublicKey, Transaction } from '@solana/web3.js';
import close from 'src/utils/close';
import { metaplex } from 'src/utils/metaplex';
import { connection } from 'src/utils/connection';
import { confirmTransaction } from 'src/utils/confirmTransaction';
import * as bs58 from 'bs58';

export async function sendPrize(creator: string, mintAddress: string, entrys: any[]) {
    let winner

    if (entrys.length === 0) {
        winner = creator;
    } else {
        let ticketsProcessed = 0;

        const raffleEntrysWallets = entrys.map((r) => {
            ticketsProcessed += r.purchasedTickets;
            return { pubkey: r.wallet, amount: r.purchasedTickets };
        });

        const maxWinners = 1;

        const winners = close(ticketsProcessed, maxWinners, raffleEntrysWallets);

        winner = winners[0];
    }


    const keypair = Keypair.fromSecretKey(
        bs58.default.decode(process.env.PK as string),
    );

    console.log({
        winner: winner,
        sender: keypair.publicKey,
        mint: mintAddress
    })


    const mintPubKey = new PublicKey(mintAddress);

    const nft = await metaplex.nfts().findByMint({
        mintAddress: mintPubKey,
    });

    const tokenStandard = nft.tokenStandard;
    const ruleSet = nft.programmableConfig?.ruleSet;

    const transferTransactionBuilder = await metaplex
        .nfts()
        .builders()
        .transfer({
            nftOrSft: {
                address: mintPubKey,
                tokenStandard: tokenStandard,
            },
            authorizationDetails: ruleSet ? { rules: ruleSet } : undefined,
            fromOwner: keypair.publicKey,
            toOwner: new PublicKey(winner),
        })
        .getInstructions()[0];


    transferTransactionBuilder.keys[9].pubkey = keypair.publicKey;
    transferTransactionBuilder.keys[10].pubkey = keypair.publicKey;


    const instructions = [transferTransactionBuilder];

    const transaction = new Transaction().add(...instructions);

    transaction.feePayer = keypair.publicKey;
    transaction.recentBlockhash = await (
        await connection.getLatestBlockhash('finalized')
    ).blockhash;


    transaction.partialSign(keypair);
    const rawTransaction = transaction.serialize();
    const txSig = await connection.sendRawTransaction(rawTransaction);

    const confirmed = await confirmTransaction({
        tx: txSig,
        connection,
    });

    const winnerTx = txSig;

    return {
        winnerTx,
        winner, 
        confirmed
    }
}