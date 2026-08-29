export function daysRemaining(medicine) {
  if (medicine.is_occasional || medicine.daily_amount <= 0) return null;
  return Math.floor(medicine.total_amount / medicine.daily_amount);
}

export function runsOutOn(medicine) {
  const days = daysRemaining(medicine);
  if (days === null) return null;
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

export function withSupply(medicine) {
  return {
    ...medicine,
    is_occasional: Boolean(medicine.is_occasional),
    days_remaining: daysRemaining(medicine),
    runs_out_on: runsOutOn(medicine),
  };
}
