import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { db } from '../db/database';

afterEach(async () => {
  cleanup();
  location.hash = '';
  await db.records.clear();
  await db.settings.clear();
});
