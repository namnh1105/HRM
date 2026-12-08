import { Page } from '@playwright/test';
import { DataTable } from '../components/DataTable';
import { Toast } from '../components/Toast';
import { ROUTES } from '../constants/roles';

export class LeavePage {
  readonly table: DataTable;
  readonly toast: Toast;

  constructor(private readonly page: Page) {
    this.table = new DataTable(page);
    this.toast = new Toast(page);
  }

  async goto() {
    await this.page.goto(ROUTES.hrLeaveRequests);
  }

  firstRowApproveButton() {
    return this.table.firstRow().getByRole('button', { name: /Duyệt/i });
  }

  firstRowRejectButton() {
    return this.table.firstRow().getByRole('button', { name: /Từ chối/i });
  }
}
