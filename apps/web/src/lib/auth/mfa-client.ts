'use client';

import {
  createClient,
} from '@/lib/supabase/client';

export type MfaStep = {
  challengeId: string;
  factorId: string;
  isEnrollment: boolean;
  qrCode?: string;
  secret?: string;
};

export async function startMfa(): Promise<MfaStep | null> {
  const supabase = createClient();
  const {
    data, error,
  } = await supabase.auth.mfa.listFactors();

  if (error) {
    throw error;
  }

  const factor = data?.totp.find((item) => item.status === 'verified');

  if (!factor) {
    return startEnrollment(supabase);
  }

  const challenge = await supabase.auth.mfa.challenge({
    factorId: factor.id,
  });

  if (challenge.error || !challenge.data) {
    throw challenge.error ?? new Error('MFA challenge failed.');
  }

  return {
    challengeId: challenge.data.id,
    factorId: factor.id,
    isEnrollment: false,
  };
}

async function startEnrollment(
  supabase: ReturnType<typeof createClient>,
): Promise<MfaStep> {
  const enrolled = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Catlas authenticator',
  });

  if (enrolled.error || !enrolled.data) {
    throw enrolled.error ?? new Error('MFA enrollment failed.');
  }

  const challenge = await supabase.auth.mfa.challenge({
    factorId: enrolled.data.id,
  });

  if (challenge.error || !challenge.data) {
    throw challenge.error ?? new Error('MFA challenge failed.');
  }

  return {
    challengeId: challenge.data.id,
    factorId: enrolled.data.id,
    isEnrollment: true,
    qrCode: `data:image/svg+xml;utf-8,${enrolled.data.totp.qr_code}`,
    secret: enrolled.data.totp.secret,
  };
}

export async function completeMfa(
  step: MfaStep,
  code: string,
): Promise<string[]> {
  const supabase = createClient();
  const {
    error,
  } = await supabase.auth.mfa.verify({
    challengeId: step.challengeId,
    code,
    factorId: step.factorId,
  });

  if (error) {
    throw error;
  }

  if (!step.isEnrollment) {
    return [];
  }

  const recoveryCodes = await supabase.auth.mfa.recoveryCodes.generate();

  return recoveryCodes.data?.codes ?? [];
}
