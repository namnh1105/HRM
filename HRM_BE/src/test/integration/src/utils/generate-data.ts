export function uniqueSuffix(): string {
  return `${Date.now()}_${Math.floor(Math.random() * 1000)}`;
}

export function uniqueEmail(prefix = 'it_user'): string {
  return `${prefix}_${uniqueSuffix()}@hrm.com`;
}

export function uniqueShiftCode(prefix = 'HC_IT'): string {
  return `${prefix}_${uniqueSuffix().slice(-6)}`.toUpperCase();
}
