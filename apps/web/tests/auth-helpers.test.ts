import {
  describe, expect, it,
} from 'vitest';
import {
  getDashboardPath,
  isAdminRole,
  normalizeRole,
} from '@/lib/auth/types';

describe('dashboard paths', () => {
  it('maps every dashboard role to its landing page', () => {
    expect(getDashboardPath('founder')).toBe('/admin/founder');
    expect(getDashboardPath('vc')).toBe('/admin/vc');
    expect(getDashboardPath('dean')).toBe('/admin/dean');
    expect(getDashboardPath('hod')).toBe('/admin/department');
    expect(getDashboardPath('committee')).toBe('/admin/department');
    expect(getDashboardPath('class_governor')).toBe('/admin/governor');
    expect(getDashboardPath('governor')).toBe('/admin/governor');
    expect(getDashboardPath('student')).toBe('/home');
  });

  it('normalizes role aliases and ignores case', () => {
    expect(normalizeRole('governor')).toBe('class_governor');
    expect(normalizeRole('department_committee')).toBe('committee');
    expect(normalizeRole(' HOD ')).toBe('hod');
  });

  it('rejects unknown roles', () => {
    expect(getDashboardPath('visitor')).toBeNull();
    expect(getDashboardPath('')).toBeNull();
  });
});

describe('admin role checks', () => {
  it('accepts every dashboard role as an admin role', () => {
    expect(isAdminRole('founder')).toBe(true);
    expect(isAdminRole('vc')).toBe(true);
    expect(isAdminRole('dean')).toBe(true);
    expect(isAdminRole('hod')).toBe(true);
    expect(isAdminRole('committee')).toBe(true);
    expect(isAdminRole('class_governor')).toBe(true);
  });

  it('keeps students and unknown roles out of admin access', () => {
    expect(isAdminRole('student')).toBe(false);
    expect(isAdminRole('visitor')).toBe(false);
  });
});
