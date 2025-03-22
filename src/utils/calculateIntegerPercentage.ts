function calculateIntegerPercentage(
  number: number,
  percentage: number,
): number {
  const decimal = percentage / 100;
  const result = number * decimal;
  const resultInteger = Math.floor(result);
  return resultInteger;
}

export { calculateIntegerPercentage };
