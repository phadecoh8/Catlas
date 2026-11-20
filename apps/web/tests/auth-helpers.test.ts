import {
  describe, expect, it,
} from 'vitest';
import {
  requiresMfa,
} from '@/lib/auth/mfa';
import {
  getDashboardPath,
} from '@/lib/auth/types';

describe('dashboard paths', () => {
  it('maps every dashboard role to its landing page', () => {
    expect(getDashboardPath('founder')).toBe('/admin/founder');
    expect(getDashboardPath('vc')).toBe('/admin/vc');
    expect(getDashboardPath('dean')).toBe('/admin/dean');
    expect(getDashboardPath('hod')).toBe('/admin/department');
    expect(getDashboardPath('governor')).toBe('/admin/governor');
    expect(getDashboardPath('student')).toBe('/home');
  });

  it('ignores case and rejects unknown roles', () => {
    expect(getDashboardPath('STUDENT')).toBe('/home');
    expect(getDashboardPath('visitor')).toBeNull();
  });
});

describe('MFA roles', () => {
  it('requires MFA for senior dashboard roles', () => {
    expect(requiresMfa('founder')).toBe(true);
    expect(requiresMfa('vc')).toBe(true);
    expect(requiresMfa('dean')).toBe(true);
    expect(requiresMfa('hod')).toBe(true);
  });

  it('does not require MFA for students or guests', () => {
    expect(requiresMfa('student')).toBe(false);
    expect(requiresMfa('visitor')).toBe(false);
  });
});
