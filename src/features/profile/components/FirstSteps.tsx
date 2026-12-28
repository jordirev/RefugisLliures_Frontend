import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Card, Column, Icon, Press, SectionHeader, Text, radius, spacing, themed, useColors, useThemed, type IconName } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

interface Step { id: 'save' | 'tell' | 'reform'; icon: IconName; done: boolean; open: () => void }

function Trail({ done }: { done: boolean }) {
  const styles = useThemed(sheet);
  const colors = useColors();
  return (
    <View style={styles.trail}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Line x1={1} y1={1} x2={1} y2="100%" stroke={done ? colors.accent : colors.border} strokeWidth={2} strokeLinecap="round" strokeDasharray={done ? undefined : [1, 6]} />
      </Svg>
    </View>
  );
}

export function FirstSteps({ hasSaved, hasReform }: { hasSaved: boolean; hasReform: boolean }) {
  const styles = useThemed(sheet);
  const colors = useColors();
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const steps: readonly Step[] = [
    { id: 'save', icon: 'heart', done: hasSaved, open: () => navigation.navigate('Tabs', hasSaved ? { screen: 'Saved', params: { list: 'favourites' } } : { screen: 'Map' }) },
    { id: 'tell', icon: 'chat', done: false, open: () => navigation.navigate('Search') },
    { id: 'reform', icon: 'tools', done: hasReform, open: () => navigation.navigate('Tabs', { screen: 'Renovations', params: { list: hasReform ? 'mine' : 'all' } }) },
  ];
  const next = steps.find((step) => !step.done);
  return (
    <Column testID="first-steps" gap={spacing.s10} style={styles.section}>
      <SectionHeader title={t('firstSteps.title')} />
      <Card>
        <View style={styles.steps}>
          {steps.map((step, index) => {
            const { id, icon, done, open } = step;
            const isNext = step === next;
            const title = t(`firstSteps.${id}`);
            const text = t(`firstSteps.${id}Text`);
            return (
              <Press key={id} testID={`first-step-${id}`} feedback="fade" accessibilityLabel={[title, done ? t('firstSteps.done') : text].join(', ')} onPress={open} style={styles.step}>
                <Column align="center">
                  <View style={[styles.stop, isNext ? styles.next : null]}>
                    <Icon name={done ? 'check' : icon} size={21} color={isNext ? colors.textOnBrand : colors.accentText} strokeWidth={done ? 2.4 : undefined} />
                  </View>
                  {index < steps.length - 1 ? <Trail done={done} /> : null}
                </Column>
                <Column flex={1} gap={spacing.s2} style={styles.words}>
                  <Text weight="semibold">{title}</Text>
                  <Text variant="small" tone="soft">{done ? t('firstSteps.done') : text}</Text>
                </Column>
                <View style={styles.arrow}><Icon name="chevronRight" size={17} color={colors.border} strokeWidth={2.2} /></View>
              </Press>
            );
          })}
        </View>
      </Card>
    </Column>
  );
}

const STOP = 44;
const sheet = themed((colors) => StyleSheet.create({
  section: { paddingTop: spacing.s8 },
  steps: { paddingVertical: spacing.s8 },
  step: { flexDirection: 'row', gap: spacing.s14, paddingTop: spacing.s8, paddingLeft: spacing.s16, paddingRight: spacing.s14 },
  stop: { width: STOP, height: STOP, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceAccent },
  next: { backgroundColor: colors.accent },
  trail: { flex: 1, width: 2, marginTop: spacing.s6, marginBottom: -spacing.s2 },
  words: { minHeight: STOP, paddingBottom: spacing.s14 },
  arrow: { height: STOP, justifyContent: 'center' },
}));
