import { Connection } from '@solana/web3.js';

const confirmTransaction = async ({
  tx,
  connection,
}: {
  tx: string;
  connection: Connection;
}): Promise<boolean> => {
  try {
    let confirmed = null;

    while (!confirmed) {
      confirmed = await connection.getTransaction(
        '424ra8JhfX7nojNHFQdKpHxYqvetvxkHWYheVMPzX2UxM17iEpuUX56HSDYWwKn8mrNkwrgG9oE3A8TsEtZksjZV',
        {
          commitment: 'confirmed',
        },
      );

      console.log(confirmed);

      // Add a delay of 1 second before the next attempt
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    if (confirmed.meta?.err) {
      return false;
    }

    return !!confirmed;
  } catch (_e) {
    return false;
  }
};

export { confirmTransaction };
