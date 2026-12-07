import type { Locator, Page } from '@playwright/test';
import { createContractState, mockContractsApi } from './api';

export const getModal = (page: Page) => page.locator('.modal');

/** Ô nhập / select / textarea trong modal theo nhãn (khớp một phần). */
export function field(page: Page, labelText: string): Locator {
  return page
    .locator('.modal .field-group', { has: page.locator('.field-label', { hasText: labelText }) })
    .locator('input, select, textarea');
}

export const EMPLOYEE_FIELD = 'ID Nhân viên';

export async function openCreateModal(page: Page) {
  await page.getByRole('button', { name: /Thêm hợp đồng/i }).click();
  await getModal(page).waitFor();
}

export async function openEditModal(page: Page, rowText: string) {
  await page.locator('tbody tr', { hasText: rowText }).getByRole('button', { name: 'Sửa' }).click();
  await getModal(page).waitFor();
}

export const save = (page: Page) => getModal(page).getByRole('button', { name: 'Lưu' }).click();

export const filePayload = (name: string, mimeType: string, size = 1024) => ({
  name,
  mimeType,
  buffer: Buffer.alloc(size, 'a'),
});

// ─── Hàm dùng riêng cho test ───────────────────────────────────────────────────────
export const URL_PATH = '/hr/contracts';
export type Form = Partial<{
  employeeId: string;
  type: string;
  start: string;
  end: string;
  signing: string;
  salary: string;
  coefficient: string;
  allowance: string;
}>;

/** Điền các trường của modal Thêm hợp đồng (chỉ điền trường được truyền vào). */
export async function fillForm(page: Page, f: Form) {
  if (f.employeeId !== undefined) await field(page, 'ID Nhân viên').fill(f.employeeId);
  if (f.type) await field(page, 'Loại hợp đồng').selectOption(f.type);
  if (f.start) await field(page, 'Từ ngày').fill(f.start);
  if (f.end) await field(page, 'Đến ngày').fill(f.end);
  if (f.signing) await field(page, 'Ngày ký').fill(f.signing);
  if (f.salary !== undefined) await field(page, 'Lương cơ bản').fill(f.salary);
  if (f.coefficient !== undefined) await field(page, 'Hệ số lương').fill(f.coefficient);
  if (f.allowance !== undefined) await field(page, 'Phụ cấp').fill(f.allowance);
}

/** Mở trang, mở modal Thêm; backend giả lập từ chối mọi POST với `message` (nếu truyền). */
export async function setupCreate(page: Page, writeErrorMessage?: string) {
  const state = createContractState(
    writeErrorMessage ? { writeError: { status: 400, message: writeErrorMessage } } : {},
  );
  await mockContractsApi(page, state);
  await page.goto(URL_PATH);
  await openCreateModal(page);
  return state;
}

export const BUG = 'Bug đã ghi nhận trong TC12 (DS TC hệ thống): ';
export const EXPECT_ERR = { timeout: 2000 };
export const ROW = 'Nguyễn Văn An'; // ct-1: DEFINITE_TERM, 01/01/2024 - 31/12/2024, 15.000.000, hệ số 1.5, phụ cấp 500.000

/** Mở trang + modal Sửa của ROW; backend giả lập từ chối mọi PUT với `message` (nếu truyền). */
export async function setupEdit(page: Page, writeErrorMessage?: string, tweak?: (s: ReturnType<typeof createContractState>) => void) {
  const state = createContractState(writeErrorMessage ? { writeError: { status: 400, message: writeErrorMessage } } : {});
  tweak?.(state);
  await mockContractsApi(page, state);
  await page.goto(URL_PATH);
  await openEditModal(page, ROW);
  return state;
}
