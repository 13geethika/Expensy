import { Ionicons } from '@expo/vector-icons';
import Decimal from 'decimal.js-light';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import { Fragment } from 'react';
import { Text, View, useWindowDimensions } from 'react-native';

import { AppText, Card } from '@/components/ui';
import { colors, radius, spacing } from '@/theme/tokens';
import { money } from '@/utils/finance';

const ringViewBoxWidth = 320;
const ringViewBoxHeight = 240;
const ringRadius = 91;
const ringStroke = 15;

function ringLabelPosition({
  length,
  offset,
  circumference,
  centerX,
  centerY,
  radius,
  width,
  height,
  scale,
}: {
  length: number;
  offset: number;
  circumference: number;
  centerX: number;
  centerY: number;
  radius: number;
  width: number;
  height: number;
  scale: number;
}) {
  const angle = -Math.PI / 2 + (offset + length / 2) / circumference * 2 * Math.PI;
  const rawX = centerX + radius * Math.cos(angle);
  const rawY = centerY + radius * Math.sin(angle);
  const horizontalDirection = Math.cos(angle);
  const anchor = Math.abs(horizontalDirection) < 0.35
    ? 'middle' as const
    : horizontalDirection < 0 ? 'start' as const : 'end' as const;
  const x = anchor === 'middle'
    ? Math.max(46 * scale, Math.min(width - 46 * scale, rawX))
    : Math.max(4, Math.min(width - 4, rawX));
  const y = Math.max(11 * scale, Math.min(height - 4 * scale, rawY));
  return { x, y, anchor };
}

export function FinancialSummary({
  income,
  expenses,
  balance,
  currency,
  periodLabel,
}: {
  income: number;
  expenses: number;
  balance: number;
  currency: string;
  periodLabel: string;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const chartWidth = Math.max(200, Math.min(ringViewBoxWidth, windowWidth - 80));
  const scale = chartWidth / ringViewBoxWidth;
  const chartHeight = ringViewBoxHeight * scale;
  const centerX = chartWidth / 2;
  const centerY = chartHeight / 2;
  const scaledRadius = ringRadius * scale;
  const scaledStroke = ringStroke * scale;
  const circumference = 2 * Math.PI * scaledRadius;
  const labelRadius = 156 * scale;
  const total = income + expenses;
  const incomeLength = total > 0 ? circumference * income / total : 0;
  const expenseLength = total > 0 ? circumference * expenses / total : 0;
  const incomePercentage = total > 0 ? Math.round(income / total * 100) : 0;
  const expensesPercentage = total > 0 ? 100 - incomePercentage : 0;
  const incomeLabelOffset = incomeLength > 0 ? 0 : circumference / 2 + expenseLength / 2;
  const expensesLabelOffset = expenseLength > 0 ? incomeLength : incomeLength / 2 + circumference / 2;
  const labelProps = {
    circumference,
    centerX,
    centerY,
    radius: labelRadius,
    width: chartWidth,
    height: chartHeight,
    scale,
  };
  const incomeLabel = ringLabelPosition({ ...labelProps, length: incomeLength, offset: incomeLabelOffset });
  const expensesLabel = ringLabelPosition({ ...labelProps, length: expenseLength, offset: expensesLabelOffset });

  return (
    <Card style={{ paddingVertical: spacing.xl }}>
      <View style={{ gap: spacing.xs }}>
        <AppText variant="title">Cash flow</AppText>
        <AppText variant="muted">{periodLabel} · income and expenses</AppText>
      </View>
      <View style={{ alignItems: 'center', gap: spacing.xl, paddingTop: spacing.sm }}>
        <View style={{ width: chartWidth, height: chartHeight, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={chartWidth} height={chartHeight} viewBox={`0 0 ${chartWidth} ${chartHeight}`}>
            <Circle
              cx={centerX}
              cy={centerY}
              r={scaledRadius}
              fill="none"
              stroke={colors.surfaceMuted}
              strokeWidth={scaledStroke}
            />
            {incomeLength > 0 ? (
              <Circle
                cx={centerX}
                cy={centerY}
                r={scaledRadius}
                fill="none"
                stroke={colors.income}
                strokeWidth={scaledStroke}
                strokeDasharray={`${incomeLength} ${circumference - incomeLength}`}
                strokeLinecap="round"
                rotation="-90"
                origin={`${centerX}, ${centerY}`}
              />
            ) : null}
            {expenseLength > 0 ? (
              <Circle
                cx={centerX}
                cy={centerY}
                r={scaledRadius}
                fill="none"
                stroke={colors.expense}
                strokeWidth={scaledStroke}
                strokeDasharray={`${expenseLength} ${circumference - expenseLength}`}
                strokeDashoffset={-incomeLength}
                strokeLinecap="round"
                rotation="-90"
                origin={`${centerX}, ${centerY}`}
              />
            ) : null}
            {total > 0 ? (
              <>
                <SvgText
                  x={incomeLabel.x}
                  y={incomeLabel.y}
                  fill={colors.income}
                  fontSize={Math.max(9, 11 * scale)}
                  fontWeight="700"
                  stroke={colors.surface}
                  strokeLinejoin="round"
                  strokeWidth={3 * scale}
                  textAnchor={incomeLabel.anchor}
                >
                  Income {incomePercentage}%
                </SvgText>
                <SvgText
                  x={expensesLabel.x}
                  y={expensesLabel.y}
                  fill={colors.expense}
                  fontSize={Math.max(9, 11 * scale)}
                  fontWeight="700"
                  stroke={colors.surface}
                  strokeLinejoin="round"
                  strokeWidth={3 * scale}
                  textAnchor={expensesLabel.anchor}
                >
                  Expenses {expensesPercentage}%
                </SvgText>
              </>
            ) : null}
          </Svg>
          <View style={{ position: 'absolute', alignItems: 'center', gap: 2, maxWidth: scaledRadius * 1.5 }}>
            <AppText variant="muted" style={{ textAlign: 'center' }}>Remaining balance</AppText>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={{ color: colors.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.8 }}
            >
              {money(balance, currency)}
            </Text>
          </View>
        </View>
        <View style={{ width: '100%', flexDirection: 'row', gap: spacing.md }}>
          <CashFlowLegend label="Income" amount={income} currency={currency} color={colors.income} />
          <CashFlowLegend label="Expenses" amount={expenses} currency={currency} color={colors.expense} />
        </View>
      </View>
    </Card>
  );
}

function CashFlowLegend({
  label,
  amount,
  currency,
  color,
}: {
  label: string;
  amount: number;
  currency: string;
  color: string;
}) {
  return (
    <View style={{ flex: 1, gap: spacing.xs, padding: spacing.md, backgroundColor: colors.surfaceMuted, borderRadius: radius.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <View style={{ width: 8, height: 8, borderRadius: radius.pill, backgroundColor: color }} />
        <AppText variant="muted">{label}</AppText>
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>
        {money(amount, currency)}
      </Text>
    </View>
  );
}

const categoryStyles: {
  terms: string[];
  icon: React.ComponentProps<typeof Ionicons>['name'];
  color: string;
  surface: string;
}[] = [
  { terms: ['food', 'grocery', 'groceries', 'restaurant', 'dining'], icon: 'fast-food-outline', color: '#9CE57C', surface: '#253C2C' },
  { terms: ['transport', 'travel', 'petrol', 'fuel', 'transit', 'car'], icon: 'car-outline', color: '#F3C36A', surface: '#453820' },
  { terms: ['home', 'housing', 'rent', 'utilities', 'electric'], icon: 'home-outline', color: '#74D6C4', surface: '#1D3A37' },
  { terms: ['health', 'medical', 'wellness'], icon: 'medkit-outline', color: '#F29486', surface: '#422C2A' },
  { terms: ['shopping', 'personal', 'clothing', 'gear'], icon: 'bag-outline', color: '#C4A4FF', surface: '#352D45' },
  { terms: ['education', 'school'], icon: 'book-outline', color: '#8DBDFF', surface: '#26384C' },
  { terms: ['entertainment', 'subscription'], icon: 'play-circle-outline', color: '#FFAC78', surface: '#443126' },
  { terms: ['goal', 'savings'], icon: 'flag-outline', color: '#F4D568', surface: '#433B24' },
];

const fallbackStyles = [
  { icon: 'pricetag-outline', color: '#A6C2B2', surface: colors.surfaceRaised },
  { icon: 'ellipse-outline', color: '#8ED8C4', surface: '#1D3A37' },
  { icon: 'leaf-outline', color: '#C4D879', surface: '#35402B' },
] as const;

export function categoryPresentation(category: string) {
  const normalized = category.toLowerCase();
  const known = categoryStyles.find((item) => item.terms.some((term) => normalized.includes(term)));
  const hash = [...normalized].reduce((total, character) => total + character.charCodeAt(0), 0);
  return known ?? fallbackStyles[hash % fallbackStyles.length];
}

type ExpensePieSlice = {
  category: string;
  percentage: number;
  startAngle: number;
  sweep: number;
  midAngle: number;
  side: 'left' | 'right';
  color: string;
  desiredY: number;
  labelLines: string[];
  labelHeight: number;
};

function assignLabelPositions(slices: ExpensePieSlice[], top: number, bottom: number, minimumGap: number) {
  const sorted = [...slices].sort((left, right) => left.desiredY - right.desiredY);
  const positions = new Map<string, number>();
  let previousY = top - minimumGap;

  for (const slice of sorted) {
    const y = Math.max(Math.min(slice.desiredY, bottom), previousY + minimumGap);
    positions.set(slice.category, y);
    previousY = y;
  }

  const overflow = previousY - bottom;
  if (overflow > 0) {
    for (const slice of sorted) {
      positions.set(slice.category, (positions.get(slice.category) ?? top) - overflow);
    }
  }

  for (let index = sorted.length - 2; index >= 0; index -= 1) {
    const current = sorted[index];
    const next = sorted[index + 1];
    positions.set(
      current.category,
      Math.min(positions.get(current.category) ?? top, (positions.get(next.category) ?? bottom) - minimumGap),
    );
  }

  if (sorted.length > 0) {
    const firstY = positions.get(sorted[0].category) ?? top;
    if (firstY < top) {
      const shift = top - firstY;
      for (const slice of sorted) {
        positions.set(slice.category, (positions.get(slice.category) ?? top) + shift);
      }
    }
  }
  return positions;
}

function wrapCategory(category: string, maxLength: number) {
  const lines: string[] = [];
  let line = '';
  for (const word of category.trim().split(/\s+/)) {
    if (word.length > maxLength) {
      if (line) lines.push(line);
      line = '';
      for (let index = 0; index < word.length; index += maxLength) {
        lines.push(word.slice(index, index + maxLength));
      }
      continue;
    }
    if (line && line.length + word.length + 1 > maxLength) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [category];
}

export function ExpensePieChart({
  categories,
}: {
  categories: { category: string; amount: number; percentage: number }[];
}) {
  const { width } = useWindowDimensions();
  const size = Math.max(220, Math.min(320, width - 80));
  const centerX = size / 2;
  const radius = size * 0.24;
  const fontSize = Math.max(9, Math.min(12, size / 27));
  const labelColumnWidth = Math.max(36, centerX - radius - 12);
  const maxCategoryLength = Math.max(5, Math.floor((labelColumnWidth - 5) / (fontSize * 0.58)));
  const total = categories.reduce((sum, item) => sum.plus(item.amount), new Decimal(0));
  let nextStartAngle = -Math.PI / 2;
  const slices = categories.map((item): ExpensePieSlice => {
    const startAngle = nextStartAngle;
    const sweep = total.gt(0) ? new Decimal(item.amount).div(total).times(Math.PI * 2).toNumber() : 0;
    const midAngle = startAngle + sweep / 2;
    nextStartAngle += sweep;
    const labelLines = wrapCategory(item.category, maxCategoryLength);
    return {
      category: item.category,
      percentage: item.percentage,
      startAngle,
      sweep,
      midAngle,
      side: Math.cos(midAngle) < 0 ? 'left' : 'right',
      color: categoryPresentation(item.category).color,
      desiredY: 0,
      labelLines,
      labelHeight: labelLines.length * fontSize * 1.1 + fontSize + 2,
    };
  });
  const leftCount = slices.filter((slice) => slice.side === 'left').length;
  const rightCount = slices.length - leftCount;
  const maximumSideCount = Math.max(leftCount, rightCount, 1);
  const tallestLabel = Math.max(...slices.map((slice) => slice.labelHeight), fontSize * 2 + 2);
  const minimumLabelGap = Math.max(tallestLabel + 4, fontSize * 2.7);
  const labelMargin = tallestLabel / 2 + 4;
  const height = Math.max(size, maximumSideCount * minimumLabelGap + labelMargin * 2);
  const centerY = height / 2;
  for (const slice of slices) {
    slice.desiredY = centerY + (radius + 4) * Math.sin(slice.midAngle);
  }
  const labelYByCategory = new Map<string, number>([
    ...assignLabelPositions(slices.filter((slice) => slice.side === 'left'), labelMargin, height - labelMargin, minimumLabelGap),
    ...assignLabelPositions(slices.filter((slice) => slice.side === 'right'), labelMargin, height - labelMargin, minimumLabelGap),
  ]);
  const labelX = (side: ExpensePieSlice['side']) => side === 'left'
    ? centerX - radius - 17
    : centerX + radius + 17;

  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.sm }}>
      <Svg width={size} height={height} viewBox={`0 0 ${size} ${height}`}>
        {slices.map((slice) => {
          const endAngle = slice.startAngle + slice.sweep;
          const startX = centerX + radius * Math.cos(slice.startAngle);
          const startY = centerY + radius * Math.sin(slice.startAngle);
          const endX = centerX + radius * Math.cos(endAngle);
          const endY = centerY + radius * Math.sin(endAngle);
          const path = `M ${centerX} ${centerY} L ${startX} ${startY} A ${radius} ${radius} 0 ${slice.sweep > Math.PI ? 1 : 0} 1 ${endX} ${endY} Z`;

          return slices.length === 1 ? (
            <Circle key={slice.category} cx={centerX} cy={centerY} r={radius} fill={slice.color} stroke={colors.background} strokeWidth={2} />
          ) : (
            <Path key={slice.category} d={path} fill={slice.color} stroke={colors.background} strokeWidth={2} />
          );
        })}
        {slices.map((slice) => {
          const edgeX = centerX + (radius + 2) * Math.cos(slice.midAngle);
          const edgeY = centerY + (radius + 2) * Math.sin(slice.midAngle);
          const elbowX = slice.side === 'left' ? centerX - radius - 6 : centerX + radius + 6;
          const textX = labelX(slice.side);
          const labelY = labelYByCategory.get(slice.category) ?? slice.desiredY;
          const lineEndX = slice.side === 'left' ? textX + 3 : textX - 3;
          const lineEndY = labelY - slice.labelHeight / 2 + fontSize * 0.55;
          const linePath = `M ${edgeX} ${edgeY} L ${elbowX} ${edgeY} L ${elbowX} ${lineEndY} L ${lineEndX} ${lineEndY}`;

          return (
            <Path key={`${slice.category}-leader`} d={linePath} fill="none" stroke={slice.color} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" />
          );
        })}
        {slices.map((slice) => {
          const textX = labelX(slice.side);
          const labelY = labelYByCategory.get(slice.category) ?? slice.desiredY;
          const anchor = slice.side === 'left' ? 'end' : 'start';
          const firstLineY = labelY - slice.labelHeight / 2 + fontSize;

          return (
            <Fragment key={`${slice.category}-label`}>
              {slice.labelLines.map((line, index) => (
                <SvgText
                  key={`${slice.category}-line-${index}`}
                  x={textX}
                  y={firstLineY + index * fontSize * 1.1}
                  fill={colors.text}
                  fontSize={fontSize}
                  fontWeight="700"
                  textAnchor={anchor}
                >
                  {line}
                </SvgText>
              ))}
              <SvgText
                x={textX}
                y={firstLineY + slice.labelLines.length * fontSize * 1.1 + 2}
                fill={colors.textMuted}
                fontSize={fontSize}
                textAnchor={anchor}
              >
                {slice.percentage.toFixed(1)}%
              </SvgText>
            </Fragment>
          );
        })}
      </Svg>
    </View>
  );
}

export function CategoryBreakdownListRow({
  category,
  amount,
  percentage,
  currency,
}: {
  category: string;
  amount: number;
  percentage: number;
  currency: string;
}) {
  const presentation = categoryPresentation(category);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <View style={{ minWidth: 45, minHeight: 29, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs, backgroundColor: presentation.surface, borderRadius: radius.sm }}>
        <Text style={{ color: presentation.color, fontSize: 12, fontWeight: '800' }}>{Math.round(percentage)}%</Text>
      </View>
      <View style={{ width: 28, height: 28, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: presentation.surface }}>
        <Ionicons name={presentation.icon} size={16} color={presentation.color} />
      </View>
      <AppText numberOfLines={1} style={{ flex: 1, fontWeight: '700' }}>{category}</AppText>
      <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.text, fontWeight: '700', textAlign: 'right', maxWidth: '36%' }}>
        {money(amount, currency)}
      </Text>
    </View>
  );
}
