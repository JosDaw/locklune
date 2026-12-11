import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { Cycle, DayLog, EpochDay, Prediction } from '@locklune/core';
import { useMemo } from 'react';
import { Text, View } from 'react-native';
import { Txt } from './ui/Text';
import { t, useLocale } from '../i18n';
import { formatDay } from '../lib/format';
import { FLOW_LABEL_KEY, MOOD_LABEL_KEY, MOOD_META, symptomLabel } from '../lib/logging';
import { computePhase, phaseForLog } from '../lib/phases';
import { colors } from '../theme/colors';
import { fonts } from '../theme/fonts';
import { CARD_SHADOW } from '../theme/shadows';

type TomorrowCardProps = {
  tomorrow: EpochDay;
  cycles: Cycle[];
  prediction: Prediction;
  recentLogs: DayLog[];
  fertility: boolean;
  avgLen: number;
  avgPeriodLen: number;
};

// Thin guard wrapper: picks which body to render before any hooks run, so each
// body calls its hooks unconditionally (keeps hook order stable across renders).
export function TomorrowCard(props: TomorrowCardProps) {
  const last = props.cycles[props.cycles.length - 1];
  const tomorrowCycleDay = last ? props.tomorrow - last.startDay + 1 : 0;

  // With a recorded cycle we can predict tomorrow's phase, flow and mood.
  if (last && tomorrowCycleDay > 0) {
    return <TomorrowCardBody {...props} last={last} tomorrowCycleDay={tomorrowCycleDay} />;
  }

  // No period on record yet: still surface a lightweight forecast built purely
  // from recently logged mood + symptoms (no cycle phase involved).
  return <TomorrowCardSimple tomorrow={props.tomorrow} recentLogs={props.recentLogs} />;
}

// Cycle-less forecast: aggregates mood + symptoms across all recent logs (not by
// cycle day, since there's no cycle) and shows the most common of each.
function TomorrowCardSimple({
  tomorrow,
  recentLogs,
}: {
  tomorrow: EpochDay;
  recentLogs: DayLog[];
}) {
  useLocale();
  const { expectedMood, topSymptoms } = useMemo(() => {
    const moodCounts: Record<number, number> = {};
    const symptomCounts: Record<string, number> = {};
    recentLogs.forEach((log) => {
      if (log.mood != null) moodCounts[log.mood] = (moodCounts[log.mood] ?? 0) + 1;
      log.symptoms.forEach((symptom) => {
        symptomCounts[symptom] = (symptomCounts[symptom] ?? 0) + 1;
      });
    });
    const moodEntries = Object.entries(moodCounts);
    const mood =
      moodEntries.length > 0
        ? Number(moodEntries.sort((first, second) => second[1] - first[1])[0]![0])
        : null;
    const symptoms = Object.entries(symptomCounts)
      .sort((first, second) => second[1] - first[1])
      .slice(0, 3)
      .map(([symptom]) => symptom);
    return { expectedMood: mood, topSymptoms: symptoms };
  }, [recentLogs]);

  // Nothing logged to forecast from - don't show an empty card.
  if (expectedMood == null && topSymptoms.length === 0) return null;

  return (
    <View
      style={{
        borderRadius: 20,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
        gap: 10,
        ...CARD_SHADOW,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="label">{t('tomorrowCard.title')}</Txt>
        <Txt variant="faint">
          {formatDay(tomorrow, { weekday: 'short', month: 'short', day: 'numeric' })}
        </Txt>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: colors.textMuted }}>
          {t('tomorrowCard.basedOnLogs')}
        </Text>
      </View>

      {expectedMood != null && MOOD_META[expectedMood] != null && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MaterialCommunityIcons
            name={MOOD_META[expectedMood]!.icon}
            size={18}
            color={MOOD_META[expectedMood]!.color}
          />
          <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted }}>
            {t('tomorrowCard.usuallyFeel', { mood: t(MOOD_LABEL_KEY[expectedMood]) })}
          </Text>
        </View>
      )}

      {topSymptoms.length > 0 && (
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: fonts.medium,
              fontSize: 11,
              color: colors.textFaint,
              letterSpacing: 0.4,
            }}
          >
            {t('tomorrowCard.commonlyLogged')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
            {topSymptoms.map((symptom) => (
              <View
                key={symptom}
                style={{
                  borderRadius: 99,
                  backgroundColor: colors.surfaceMuted,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted }}>
                  {symptomLabel(symptom)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function TomorrowCardBody({
  tomorrow,
  cycles,
  prediction,
  recentLogs,
  fertility,
  avgLen,
  avgPeriodLen,
  last,
  tomorrowCycleDay,
}: TomorrowCardProps & { last: Cycle; tomorrowCycleDay: number }) {
  useLocale();
  // Is tomorrow still within an ongoing period? The average-based estimate is
  // only trustworthy while today hasn't already reached it - once an open
  // (un-ended) period has run past the average, trust that it's still going
  // instead of letting a stale average say it's already over.
  const today = tomorrow - 1;
  const avgPeriodEstimateEnd = last.startDay + Math.max(1, Math.round(avgPeriodLen)) - 1;
  const periodAlreadyOverdue = last.endDay === null && today > avgPeriodEstimateEnd;
  const ongoingPeriodEnd =
    last.endDay === null
      ? Math.max(avgPeriodEstimateEnd, periodAlreadyOverdue ? tomorrow : 0)
      : null;
  const ongoingPeriodTomorrow = ongoingPeriodEnd !== null && tomorrow <= ongoingPeriodEnd;
  const isLastOngoingDay =
    !periodAlreadyOverdue && ongoingPeriodEnd !== null && tomorrow === ongoingPeriodEnd;

  // Is tomorrow a predicted future period?
  const predictedUpcoming = prediction.upcoming.find(
    (upcoming) => tomorrow >= upcoming.periodStart && tomorrow <= upcoming.periodEnd,
  );
  const isLastPredictedDay = predictedUpcoming != null && tomorrow === predictedUpcoming.periodEnd;

  const isPeriod = ongoingPeriodTomorrow || predictedUpcoming != null;
  const isPeriodEnding = isPeriod && (isLastOngoingDay || isLastPredictedDay);

  const isOvulation =
    fertility && prediction.upcoming.some((upcoming) => upcoming.ovulationDay === tomorrow);
  const isFertile =
    fertility &&
    !isOvulation &&
    prediction.upcoming.some(
      (upcoming) =>
        tomorrow >= upcoming.fertileWindow.start && tomorrow <= upcoming.fertileWindow.end,
    );

  const next = prediction.upcoming[0];
  const tomorrowPhase = computePhase(isPeriod, tomorrowCycleDay, next, tomorrow, fertility);

  // Historical flow and mood for tomorrow's cycle day across past cycles
  const { expectedFlow, expectedMood } = useMemo(() => {
    const flowValues: number[] = [];
    const moodCounts: Record<number, number> = {};
    recentLogs.forEach((log) => {
      for (let index = cycles.length - 1; index >= 0; index--) {
        if (log.day >= cycles[index]!.startDay) {
          if (log.day - cycles[index]!.startDay + 1 === tomorrowCycleDay) {
            if (log.flow != null) flowValues.push(log.flow);
            if (log.mood != null) moodCounts[log.mood] = (moodCounts[log.mood] ?? 0) + 1;
          }
          break;
        }
      }
    });
    const flow =
      flowValues.length > 0 && isPeriod
        ? Math.round(flowValues.reduce((sum, flowValue) => sum + flowValue, 0) / flowValues.length)
        : null;
    const moodEntries = Object.entries(moodCounts);
    const mood =
      moodEntries.length > 0
        ? Number(moodEntries.sort((first, second) => second[1] - first[1])[0]![0])
        : null;
    return { expectedFlow: flow, expectedMood: mood };
  }, [isPeriod, recentLogs, cycles, tomorrowCycleDay]);

  const phaseSymptoms = useMemo(() => {
    if (!tomorrowPhase) return [];
    const counts: Record<string, number> = {};
    recentLogs.forEach((log) => {
      if (
        phaseForLog(log.day, cycles, avgLen, avgPeriodLen, prediction.lutealPhaseDays) ===
        tomorrowPhase.id
      ) {
        log.symptoms.forEach((symptom) => {
          counts[symptom] = (counts[symptom] ?? 0) + 1;
        });
      }
    });
    return Object.entries(counts)
      .sort((first, second) => second[1] - first[1])
      .slice(0, 3)
      .map(([symptom]) => symptom);
  }, [recentLogs, cycles, tomorrowPhase, avgLen, avgPeriodLen, prediction.lutealPhaseDays]);

  let statusIcon: keyof typeof Ionicons.glyphMap = 'ellipse-outline';
  let statusColor: string = colors.textMuted;
  let statusText = t('tomorrowCard.dayOfCycle', { day: tomorrowCycleDay });

  if (isPeriod) {
    statusIcon = isPeriodEnding ? 'checkmark-circle-outline' : 'ellipse';
    statusColor = colors.period;
    if (isPeriodEnding) {
      statusText = t('tomorrowCard.periodEnding');
    } else {
      statusText = ongoingPeriodTomorrow
        ? t('tomorrowCard.periodContinues')
        : t('tomorrowCard.periodExpected');
    }
  } else if (isOvulation) {
    statusIcon = 'leaf-outline';
    statusColor = colors.ovulation;
    statusText = t('tomorrowCard.ovulation');
  } else if (isFertile) {
    statusIcon = 'star-outline';
    statusColor = colors.fertile;
    statusText = t('tomorrowCard.fertile');
  }

  return (
    <View
      style={{
        borderRadius: 20,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        padding: 16,
        gap: 10,
        ...CARD_SHADOW,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Txt variant="label">{t('tomorrowCard.title')}</Txt>
        <Txt variant="faint">
          {formatDay(tomorrow, { weekday: 'short', month: 'short', day: 'numeric' })}
        </Txt>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name={statusIcon} size={14} color={statusColor} />
        <Text style={{ fontFamily: fonts.regular, fontSize: 13, color: statusColor }}>
          {statusText}
        </Text>
      </View>

      {/* Expected flow - only shown during period days */}
      {isPeriod && expectedFlow != null && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            {[1, 2, 3, 4].map((level) => (
              <Ionicons
                key={level}
                name="water"
                size={15}
                color={level <= expectedFlow ? colors.period : colors.period + '28'}
              />
            ))}
          </View>
          <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted }}>
            {t('tomorrowCard.flowExpected', { flow: t(FLOW_LABEL_KEY[expectedFlow]) })}
          </Text>
        </View>
      )}

      {/* Expected mood */}
      {expectedMood != null && MOOD_META[expectedMood] != null && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MaterialCommunityIcons
            name={MOOD_META[expectedMood]!.icon}
            size={18}
            color={MOOD_META[expectedMood]!.color}
          />
          <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: colors.textMuted }}>
            {t('tomorrowCard.usuallyMood', { mood: t(MOOD_LABEL_KEY[expectedMood]) })}
          </Text>
        </View>
      )}

      {phaseSymptoms.length > 0 && (
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: fonts.medium,
              fontSize: 11,
              color: colors.textFaint,
              letterSpacing: 0.4,
            }}
          >
            {t('tomorrowCard.oftenLogged')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
            {phaseSymptoms.map((symptom) => (
              <View
                key={symptom}
                style={{
                  borderRadius: 99,
                  backgroundColor: colors.surfaceMuted,
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ fontFamily: fonts.regular, fontSize: 11, color: colors.textMuted }}>
                  {symptomLabel(symptom)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
