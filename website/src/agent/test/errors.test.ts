import { describe, expect, it } from 'vitest';
import { initErrorTracking, reportError } from '../errors';

describe('error tracking', () => {
  it('stays off without a DSN', async () => {
    await initErrorTracking({});
    expect(() => reportError(new Error('boom'))).not.toThrow();
  });
});
