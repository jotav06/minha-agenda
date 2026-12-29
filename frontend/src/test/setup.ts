import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { db } from '../db/database';

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  location.hash = '';
  await db.records.clear();
  await db.settings.clear();
  await db.syncState.clear();
  await db.syncMeta.clear();
  await db.syncConflicts.clear();
});
