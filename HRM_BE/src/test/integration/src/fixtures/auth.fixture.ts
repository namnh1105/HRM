import { test as base, expect } from '@playwright/test';
import path from 'path';

export const hrTest = base.extend({});
hrTest.use({ storageState: path.join(__dirname, '../../.auth/hr.json') });

export const adminTest = base.extend({});
adminTest.use({ storageState: path.join(__dirname, '../../.auth/admin.json') });

export { expect };
