// 節日設定表：日期到了自動出現，過期自動消失（看訪客電腦的時間，不用重新部署）。
// from、to 都是當天包含在內。之後要加春節、聖誕節，在這裡多加一筆就好。
export const HOLIDAYS = [
  // 1/20 休業式，1/21 起寒假
  { id: 'new-year-2027', from: '2027-01-01', to: '2027-01-20', snow: true, wish: true },
];

function startOfDay(ymd, addDays = 0) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d + addDays);
}

export function activeHoliday(now = new Date()) {
  return HOLIDAYS.find((h) => now >= startOfDay(h.from) && now < startOfDay(h.to, 1)) ?? null;
}
