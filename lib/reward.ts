export const REWARD_SHARE_DAYS = 14;

export function dayShareAmount(totalReward: number, day: number, totalDays = REWARD_SHARE_DAYS) {
  const days = Math.max(1, Math.trunc(totalDays));
  const base = Math.floor(totalReward / days);
  const remainder = totalReward % days;
  return base + (day <= remainder ? 1 : 0);
}

export function earnedReward(totalReward: number, totalDays: number, earnedDays: Iterable<number>) {
  let amount = 0;
  for (const day of new Set(earnedDays)) {
    if (day >= 1 && day <= totalDays) amount += dayShareAmount(totalReward, day, totalDays);
  }
  return amount;
}
