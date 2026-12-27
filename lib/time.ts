export const dhakaDate = (d: Date | string = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date(d));
export const dayNumber = (approvedAt: string) =>
  Math.round((Date.parse(dhakaDate()) - Date.parse(dhakaDate(approvedAt))) / 86400000) + 1;
