export function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export function formatMonthPicker(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}
