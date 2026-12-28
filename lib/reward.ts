export const REWARD_SHARE_DAYS = 14;

export function dayShareAmount(totalReward: number, day: number) {
  const base = Math.floor(totalReward / REWARD_SHARE_DAYS);
  const remainder = totalReward % REWARD_SHARE_DAYS;
  return base + (day <= remainder ? 1 : 0);
}

export function earnedReward(totalReward: number, earnedDays: Iterable<number>) {
  let amount = 0;
  for (const day of new Set(earnedDays)) {
    if (day >= 1 && day <= REWARD_SHARE_DAYS) amount += dayShareAmount(totalReward, day);
  }
  return amount;
}
