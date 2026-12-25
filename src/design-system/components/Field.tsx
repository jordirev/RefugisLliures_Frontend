import React, { useState } from 'react';
import { Keyboard, StyleSheet, TextInput, View, type TextInputProps, type ViewInstance } from 'react-native';
import { useTranslation } from '../../hooks/useTranslation';
import { layout, radius, spacing, typography } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Icon, Press, Row, Text, useScreenBlocked } from '../primitives';
import { IconButton } from './IconButton';
import { Fold } from './Fold';
import { Card, ListRow, Rows } from './Card';
import { useRevealOnOpen, useRevealWhileTyping } from './reveal';

interface FieldFrameProps {
  label: string;
  optional?: boolean;
  approximate?: boolean;
  error?: string | null;
  hint?: string;
  ok?: string | null;
  /** El que la pantalla ha d'ensenyar sencer en escriure-hi o en obrir-lo. */
  frame: React.Ref<ViewInstance>;
  children: React.ReactNode;
}

function FieldFrame({ label, optional, approximate, error, hint, ok, frame, children }: FieldFrameProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  return (
    <View ref={frame} collapsable={false} style={styles.frame}>
      <Row gap={spacing.s6} style={styles.label}>
        <Text variant="small" weight="semibold">
          {label}
          {optional ? <Text variant="small" tone="soft">{` ${t('ds.optional')}`}</Text> : null}
        </Text>
        {approximate ? <Text variant="caption" weight="semibold" tone="warning">{t('ds.approx')}</Text> : null}
      </Row>
      {children}
      {error ? (
        <Row gap={spacing.s6} align="flex-start" accessibilityRole="alert">
          <Icon name="warning" size={17} color={colors.danger} />
          <Text variant="small" weight="medium" tone="danger" style={styles.flex}>{error}</Text>
        </Row>
      ) : null}
      {ok && !error ? (
        <Row gap={spacing.s6}>
          <Icon name="check" size={17} color={colors.accentText} strokeWidth={2.2} />
          <Text variant="small" weight="medium" tone="accent">{ok}</Text>
        </Row>
      ) : null}
      {hint ? <Text variant="small" tone="soft">{hint}</Text> : null}
    </View>
  );
}

export interface FieldProps extends Omit<TextInputProps, 'style' | 'editable'> {
  label: string;
  optional?: boolean;
  approximate?: boolean;
  error?: string | null;
  hint?: string;
  ok?: string | null;
  /** Alçada del text quan n'hi caben unes quantes línies. */
  area?: number;
  password?: boolean;
  /** El que ajuda a omplir el camp i s'ha de veure mentre s'hi escriu, com les condicions de la contrasenya. */
  below?: React.ReactNode;
}

export function Field({ label, optional, approximate, error, hint, ok, area, password, below, ...input }: FieldProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const blocked = useScreenBlocked();
  const frame = useRevealWhileTyping(focused);
  return (
    <FieldFrame frame={frame} label={label} optional={optional} approximate={approximate} error={error} hint={hint} ok={ok}>
      <View style={[styles.box, error ? styles.boxError : focused ? styles.boxFocused : null, area ? styles.boxArea : null, blocked ? styles.blocked : null]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={colors.textSoft}
          selectionColor={colors.accent}
          {...input}
          editable={!blocked}
          multiline={!!area}
          secureTextEntry={password && !visible}
          autoCapitalize={password ? 'none' : input.autoCapitalize}
          // En ensenyar-la, el teclat la tractaria com un text qualsevol: l'aprendria i la suggeriria
          autoCorrect={password ? false : input.autoCorrect}
          spellCheck={password ? false : input.spellCheck}
          onFocus={(event) => {
            setFocused(true);
            input.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            input.onBlur?.(event);
          }}
          style={[styles.input, area ? { minHeight: area, textAlignVertical: 'top' } : null]}
        />
        {password ? (
          <IconButton icon="eye" label={t(visible ? 'ds.hidePassword' : 'ds.showPassword')} color={visible ? colors.accentText : colors.text} onPress={() => setVisible((v) => !v)} style={styles.inputAction} />
        ) : null}
      </View>
      {below ? <View style={styles.below}>{below}</View> : null}
    </FieldFrame>
  );
}

interface DisclosureFieldProps {
  label: string;
  value: string;
  placeholder?: string;
  icon?: 'calendar' | 'chevronDown';
  error?: string | null;
  hint?: string;
  ok?: string | null;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  testID?: string;
}

/** Camp que obre les seves opcions a sota, sense tapar la pantalla amb cap finestra. */
export function DisclosureField({ label, value, placeholder, icon = 'chevronDown', error, hint, ok, open, onToggle, children, testID }: DisclosureFieldProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const frame = useRevealOnOpen(open);
  return (
    <FieldFrame frame={frame} label={label} error={error} hint={hint} ok={ok}>
      <Press testID={testID} feedback="fade" onPress={() => { Keyboard.dismiss(); onToggle(); }} accessibilityLabel={`${label}, ${value || placeholder || ''}`} accessibilityState={{ expanded: open }} style={[styles.box, error ? styles.boxError : open ? styles.boxFocused : null]}>
        <Text style={styles.flex} tone={value ? 'default' : 'soft'} numberOfLines={1}>{value || placeholder}</Text>
        <Icon name={icon} size={icon === 'calendar' ? 22 : 18} color={icon === 'calendar' ? colors.text : colors.textSoft} strokeWidth={icon === 'calendar' ? 1.75 : 2} />
      </Press>
      <Fold open={open} gap={spacing.s6}>{children}</Fold>
    </FieldFrame>
  );
}

export interface Option<T extends string> { value: T; label: string }

export function SelectField<T extends string>({ label, value, options, onChange, hint, testID }: { label: string; value: T; options: readonly Option<T>[]; onChange: (value: T) => void; hint?: string; testID?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <DisclosureField testID={testID} label={label} value={options.find((option) => option.value === value)?.label ?? ''} open={open} onToggle={() => setOpen((v) => !v)} hint={hint}>
      <Card>
        <Rows>
          {options.map((option) => (
            <ListRow key={option.value} title={option.label} right={option.value === value ? 'check' : null} selected={option.value === value} onPress={() => { onChange(option.value); setOpen(false); }} />
          ))}
        </Rows>
      </Card>
    </DisclosureField>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  frame: { gap: spacing.s6 },
  below: { marginTop: spacing.s6 },
  // La línia de text és més alta que la lletra: sense això el nom queda lluny del camp
  label: { marginBottom: -2 },
  box: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.s10, paddingVertical: 11, paddingHorizontal: 15, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.field },
  boxError: { borderColor: colors.danger },
  boxFocused: { borderColor: colors.accent, boxShadow: `0px 0px 0px 1px ${colors.accent}` },
  boxArea: { alignItems: 'flex-start' },
  blocked: { opacity: 0.42 },
  input: { ...typography.body, flex: 1, minWidth: 0, minHeight: 24, padding: 0, color: colors.text, outlineStyle: 'none' } as any,
  inputAction: { marginVertical: -10, marginRight: -12, width: layout.touch },
}));
