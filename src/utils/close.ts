function randomIntFromInterval(
  max: number,
  array: { pubkey: string; amount: number }[],
) {
  const index = Math.floor(Math.random() * max);

  let lastEnd = 0;
  const winner = array.find(({ amount }) => {
    const start = lastEnd;
    const end = start + amount - 1;

    lastEnd = end + 1;

    return index >= start && index <= end;
  });

  return winner?.pubkey;
}

export const close = (
  ticketsSold: number,
  maxWinners: number,
  array: { pubkey: string; amount: number }[],
) => {
  const winners = [] as string[];

  const getWinner = (): string => {
    const winner = randomIntFromInterval(ticketsSold, array) as string;

    if (winners.includes(winner)) {
      return getWinner();
    }

    return winner;
  };

  for (let i = 1; i <= maxWinners; i += 1) {
    winners.push(getWinner());
  }

  return winners;
};

export default close;
