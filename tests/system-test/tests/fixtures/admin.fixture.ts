import { test as base, expect } from '@playwright/test';
import * as path from 'path';

export const test = base.extend({});

test.use({ storageState: path.join(__dirname, '../../.auth/admin.json') });

export { expect };
