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
    expect(getDashboardPath('school')).toBe('/admin/school');
    expect(getDashboardPath('faculty')).toBe('/admin/faculty');
    expect(getDashboardPath('dean')).toBe('/admin/faculty');
    expect(getDashboardPath('hod')).toBe('/admin/department');
    expect(getDashboardPath('class_governor')).toBe('/admin/governor');
    expect(getDashboardPath('governor')).toBe('/admin/governor');
    expect(getDashboardPath('student')).toBe('/home');
  });

  it('maps legacy VC roles to the School dashboard', () => {
    expect(getDashboardPath('vc')).toBe('/admin/school');
    expect(getDashboardPath('vice_chancellor')).toBe('/admin/school');
  });

  it('normalizes role aliases and ignores case', () => {
    expect(normalizeRole('vc')).toBe('school');
    expect(normalizeRole('vice_chancellor')).toBe('school');
    expect(normalizeRole('governor')).toBe('class_governor');
    expect(normalizeRole('department_committee')).toBe('hod');
    expect(normalizeRole('committee')).toBe('hod');
    expect(normalizeRole('dean')).toBe('faculty');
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
    expect(isAdminRole('school')).toBe(true);
    expect(isAdminRole('vc')).toBe(true);
    expect(isAdminRole('faculty')).toBe(true);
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
