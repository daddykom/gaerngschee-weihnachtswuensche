import {
  loadPersistedAdminOrderStatuses,
  persistAdminOrderStatuses,
} from './admin-order-status-storage';

describe('admin order status storage', () => {
  const key = 'gaerngschee.admin-order-statuses';

  beforeEach(() => localStorage.removeItem(key));
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(key);
  });

  it('returns no preference when nothing has been saved', () => {
    expect(loadPersistedAdminOrderStatuses()).toBeNull();
  });

  it('round-trips the selected statuses and an explicitly empty selection', () => {
    persistAdminOrderStatuses(['definitive', 'ready_for_pickup']);
    expect(loadPersistedAdminOrderStatuses()).toEqual(['definitive', 'ready_for_pickup']);
    persistAdminOrderStatuses([]);
    expect(loadPersistedAdminOrderStatuses()).toEqual([]);
  });

  it('rejects malformed data and unknown or non-string statuses', () => {
    for (const raw of [
      '{',
      'null',
      '{}',
      '"definitive"',
      '["unknown"]',
      '[1]',
      '["released",null]',
    ]) {
      localStorage.setItem(key, raw);
      expect(loadPersistedAdminOrderStatuses()).toBeNull();
    }
  });

  it('tolerates unavailable browser storage when reading and writing', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    expect(loadPersistedAdminOrderStatuses()).toBeNull();
    expect(() => persistAdminOrderStatuses(['released'])).not.toThrow();
  });
});
