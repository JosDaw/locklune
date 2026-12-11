import {
  FERTILE_AFTER_OVULATION,
  FERTILE_BEFORE_OVULATION,
  todayEpochDay,
  type Cycle,
  type CyclePrediction,
  type EpochDay,
} from '@locklune/core';
import { colors } from '../theme/colors';

/** Stable phase identifier - used for logic/equality and as the i18n key suffix. */
export type PhaseId = 'menstrual' | 'follicular' | 'ovulatory' | 'luteal';
export type PhaseInfo = { id: PhaseId; color: string };

/** i18n key for a phase id (translate for display; never compare translated text). */
export function phaseLabelKey(id: PhaseId): string {
  return `data.phase.${id}`;
}

/** Accent colours for the two phases that aren't already in the palette. */
const FOLLICULAR_COLOR = '#86EFAC';
const LUTEAL_COLOR = '#C084FC';

/** Current cycle phase (id + colour) for the hero subtitle and ring, or null. */
export function computePhase(
  onPeriod: boolean,
  cycleDay: number,
  next: CyclePrediction | undefined,
  today: EpochDay,
  fertility: boolean,
): PhaseInfo | null {
  if (!cycleDay) return null;
  if (onPeriod) return { id: 'menstrual', color: colors.danger };
  if (!fertility || !next) return null;
  if (today >= next.fertileWindow.start && today <= next.fertileWindow.end)
    return { id: 'ovulatory', color: colors.ovulation };
  if (today < next.fertileWindow.start) return { id: 'follicular', color: FOLLICULAR_COLOR };
  return { id: 'luteal', color: LUTEAL_COLOR };
}

/**
 * Phase id for a past logged day, derived from cycle averages - except the
 * menstrual cutoff, which uses that cycle's own recorded bleed length when
 * known (an actual period that ran longer than average must stay "menstrual"
 * for its real length, not just the average), and the luteal phase, which
 * uses the app's actual (configured/learned) value rather than a fixed guess -
 * otherwise a custom luteal-phase setting would silently disagree with the
 * phase shown elsewhere for the same day.
 */
export function phaseForLog(
  day: EpochDay,
  cycles: Cycle[],
  avgLen: number,
  avgPeriodLen: number,
  lutealPhaseDays: number,
  today: EpochDay = todayEpochDay(),
): PhaseId | null {
  let cycleStart: number | null = null;
  let matchedCycle: Cycle | null = null;
  for (let index = cycles.length - 1; index >= 0; index--) {
    if (day >= cycles[index]!.startDay) {
      cycleStart = cycles[index]!.startDay;
      matchedCycle = cycles[index]!;
      break;
    }
  }
  if (cycleStart === null || matchedCycle === null) return null;
  const cycleDay = day - cycleStart + 1;
  const menstrualLen =
    matchedCycle.endDay != null
      ? matchedCycle.endDay - cycleStart + 1
      : today >= cycleStart
        ? Math.max(avgPeriodLen, today - cycleStart + 1)
        : avgPeriodLen;
  const ovDay = avgLen - lutealPhaseDays;
  const fertStart = ovDay - FERTILE_BEFORE_OVULATION;
  if (cycleDay <= menstrualLen) return 'menstrual';
  if (cycleDay < fertStart) return 'follicular';
  if (cycleDay <= ovDay + FERTILE_AFTER_OVULATION) return 'ovulatory';
  return 'luteal';
}
