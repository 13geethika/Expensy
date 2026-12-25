import { useEffect, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

import { AppText, ChoiceChips } from '@/components/ui';
import { colors, radius, spacing } from '@/theme/tokens';
import type { DashboardPeriod } from '@/utils/finance';

const months = Array.from({ length: 12 }, (_, month) =>
  new Date(2000, month, 1).toLocaleDateString(undefined, { month: 'short' }),
);

export function DashboardPeriodPicker({
  period,
  onChange,
  firstYear,
  showTypeControl = true,
}: {
  period: DashboardPeriod;
  onChange: (period: DashboardPeriod) => void;
  firstYear: number;
  showTypeControl?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [viewYear, setViewYear] = useState(Number(period.value.slice(0, 4)));
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const selectedYear = Number(period.value.slice(0, 4));
  const minYear = Math.min(firstYear, selectedYear);
  const maxYear = Math.max(currentYear, selectedYear);
  const years = Array.from({ length: maxYear - minYear + 1 }, (_, index) => minYear + index);
  const periodLabel = period.type === 'year'
    ? period.value
    : new Date(`${period.value}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  useEffect(() => {
    setViewYear(selectedYear);
  }, [selectedYear]);

  const selectType = (type: string) => {
    if (type !== 'month' && type !== 'year') return;
    if (type === period.type) return;
    const value = type === 'year'
      ? String(selectedYear)
      : `${selectedYear}-${period.type === 'month' ? period.value.slice(5, 7) : '01'}`;
    onChange({ type, value });
  };

  const chooseMonth = (month: number) => {
    const selectedDate = `${viewYear}-${String(month + 1).padStart(2, '0')}`;
    onChange({ type: 'month', value: selectedDate });
    setVisible(false);
  };

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Choose reporting period, currently ${periodLabel}`}
        onPress={() => setVisible(true)}
        style={({ pressed }) => [styles.periodButton, pressed && styles.pressed]}
      >
        <Text style={styles.periodButtonText}>{periodLabel}</Text>
        <Text style={styles.periodButtonIcon}>⌄</Text>
      </Pressable>
      <Modal
        animationType="fade"
        onRequestClose={() => setVisible(false)}
        transparent
        visible={visible}
      >
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <AppText variant="title">Select period</AppText>
              <Pressable accessibilityRole="button" accessibilityLabel="Close period selector" onPress={() => setVisible(false)} style={styles.closeButton}>
                <Text style={styles.closeText}>×</Text>
              </Pressable>
            </View>
            {showTypeControl ? (
              <ChoiceChips
                value={period.type}
                onChange={selectType}
                options={[{ label: 'Month', value: 'month' }, { label: 'Year', value: 'year' }]}
              />
            ) : null}
            {period.type === 'month' ? (
              <>
                <View style={styles.yearNavigation}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Previous year"
                    disabled={viewYear <= minYear}
                    onPress={() => setViewYear((year) => year - 1)}
                    style={styles.yearArrow}
                  >
                    <Text style={[styles.yearArrowText, viewYear <= minYear && styles.disabledText]}>‹</Text>
                  </Pressable>
                  <AppText style={styles.yearLabel}>{viewYear}</AppText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Next year"
                    disabled={viewYear >= currentYear}
                    onPress={() => setViewYear((year) => year + 1)}
                    style={styles.yearArrow}
                  >
                    <Text style={[styles.yearArrowText, viewYear >= currentYear && styles.disabledText]}>›</Text>
                  </Pressable>
                </View>
                <View style={styles.grid}>
                  {months.map((month, index) => {
                    const value = `${viewYear}-${String(index + 1).padStart(2, '0')}`;
                    const selected = period.value === value;
                    const future = viewYear === currentYear && index > currentMonth;
                    return (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled: future }}
                        disabled={future}
                        key={month}
                        onPress={() => chooseMonth(index)}
                        style={[styles.gridOption, selected && styles.gridOptionSelected, future && styles.gridOptionDisabled]}
                      >
                        <Text style={[styles.gridOptionText, selected && styles.gridOptionTextSelected, future && styles.disabledText]}>
                          {month}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : (
              <View style={styles.grid}>
                {years.map((year) => {
                  const selected = period.value === String(year);
                  return (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      key={year}
                      onPress={() => {
                        onChange({ type: 'year', value: String(year) });
                        setVisible(false);
                      }}
                      style={[styles.gridOption, selected && styles.gridOptionSelected]}
                    >
                      <Text style={[styles.gridOptionText, selected && styles.gridOptionTextSelected]}>{year}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = {
  periodButton: {
    minHeight: 40,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  periodButtonText: { color: colors.text, fontSize: 13, fontWeight: '700' as const },
  periodButtonIcon: { color: colors.lime, fontSize: 18, fontWeight: '700' as const, marginTop: -4 },
  overlay: { flex: 1, justifyContent: 'center' as const, padding: spacing.lg, backgroundColor: '#00000099' },
  modalCard: { gap: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  modalHeader: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const },
  closeButton: { width: 36, height: 36, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted },
  closeText: { color: colors.text, fontSize: 24, lineHeight: 28 },
  yearNavigation: { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'space-between' as const, paddingHorizontal: spacing.sm },
  yearArrow: { width: 44, height: 40, alignItems: 'center' as const, justifyContent: 'center' as const, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  yearArrowText: { color: colors.lime, fontSize: 28, lineHeight: 32 },
  yearLabel: { fontSize: 18, fontWeight: '800' as const },
  grid: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm },
  gridOption: { width: '31%' as const, minHeight: 46, alignItems: 'center' as const, justifyContent: 'center' as const, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceMuted },
  gridOptionSelected: { borderColor: colors.lime, backgroundColor: colors.lime },
  gridOptionDisabled: { opacity: 0.45 },
  gridOptionText: { color: colors.text, fontSize: 14, fontWeight: '700' as const },
  gridOptionTextSelected: { color: colors.forest },
  disabledText: { color: colors.textMuted },
  pressed: { opacity: 0.75 },
};
