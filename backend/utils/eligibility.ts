// Whole-blood donation recovery interval guidance: 90 days between donations.
export const DONATION_RECOVERY_DAYS = 90;

export interface EligibilityResult {
  isEligible: boolean;
  nextEligibleDate: string | null;
  daysRemaining: number;
  eligibilityReason: string;
}

export function evaluateDonationEligibility(
  lastDonationDate: string | Date | null | undefined,
  age?: number
): EligibilityResult {
  if (typeof age === 'number' && (age < 18 || age > 65)) {
    return {
      isEligible: false,
      nextEligibleDate: null,
      daysRemaining: 0,
      eligibilityReason: 'Donor age must be within 18–65 years.',
    };
  }

  if (!lastDonationDate) {
    return {
      isEligible: true,
      nextEligibleDate: null,
      daysRemaining: 0,
      eligibilityReason: 'Eligible (no recent donation recorded within 90 days)',
    };
  }

  const parsed = lastDonationDate instanceof Date ? lastDonationDate : new Date(lastDonationDate);
  if (Number.isNaN(parsed.getTime())) {
    return {
      isEligible: true,
      nextEligibleDate: null,
      daysRemaining: 0,
      eligibilityReason: 'Eligible to donate',
    };
  }

  const nextDate = new Date(parsed.getTime() + DONATION_RECOVERY_DAYS * 24 * 60 * 60 * 1000);
  const now = new Date();

  if (nextDate.getTime() <= now.getTime()) {
    return {
      isEligible: true,
      nextEligibleDate: nextDate.toISOString(),
      daysRemaining: 0,
      eligibilityReason: 'Eligible (90-day recovery period completed)',
    };
  }

  const msRemaining = nextDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(msRemaining / (24 * 60 * 60 * 1000));

  return {
    isEligible: false,
    nextEligibleDate: nextDate.toISOString(),
    daysRemaining,
    eligibilityReason: `In recovery window (${daysRemaining} day${daysRemaining === 1 ? '' : 's'} remaining of 90-day interval)`,
  };
}
