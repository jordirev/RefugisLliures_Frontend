import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Column, Icon, Row, Text, spacing, themed, useColors, useThemed } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { PASSWORD_RULES, passwordRulePasses } from '../../utils/accountRules';

const KEYS = { length: 'ruleLength', case: 'ruleCase', number: 'ruleNumber', special: 'ruleSpecial' } as const;

/** Condicions de la contrasenya, que es marquen mentre s'escriu. */
export function PasswordRules({ password }: { password: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  return (
    <Column gap={spacing.s6}>
      {PASSWORD_RULES.map((rule) => {
        const passes = passwordRulePasses(rule, password);
        const key = rule === 'special' && password && !passes ? 'ruleSpecialMissing' : KEYS[rule];
        return (
          <Row key={rule} gap={spacing.s8} accessible accessibilityState={{ checked: passes }} accessibilityLabel={t(`entry.signUp.${key}`)}>
            {passes ? <Icon name="check" size={18} color={colors.accentText} strokeWidth={2.4} /> : <View style={styles.pending}><View style={styles.dot} /></View>}
            <Text variant="small" weight={passes ? 'medium' : 'regular'} tone={passes ? 'default' : 'soft'}>{t(`entry.signUp.${key}`)}</Text>
          </Row>
        );
      })}
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  pending: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
}));
