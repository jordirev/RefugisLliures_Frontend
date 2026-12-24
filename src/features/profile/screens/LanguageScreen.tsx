import React from 'react';
import { StyleSheet } from 'react-native';
import { Body, Card, Header, ListRow, Rows, Screen, Text, spacing } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { useUpdateUserProfile } from '../../../hooks/useUsersQuery';
import { changeLanguage, forgetLanguageChoice, keepLanguageChoice, LANGUAGES, type LanguageCode } from '../../../i18n';

const ORDER: readonly LanguageCode[] = ['ca', 'eu', 'es', 'fr', 'en'];

export function LanguageScreen() {
  const { t, i18n } = useTranslation();
  const { firebaseUser } = useAuth();
  const { mutate: updateProfile } = useUpdateUserProfile();
  const pick = (language: LanguageCode) => {
    void changeLanguage(language);
    // També al compte: si no, en tornar a entrar l'app recuperaria l'idioma antic
    if (!firebaseUser) return;
    void keepLanguageChoice(language);
    updateProfile({ uid: firebaseUser.uid, data: { language } }, { onSuccess: (saved) => { if (saved?.language === language) void forgetLanguageChoice(); } });
  };
  return (
    <Screen testID="language-screen">
      <Header title={t('prefs.language')} />
      <Body gap={spacing.s12} padding={styles.body}>
        <Card>
          <Rows>
            {ORDER.map((code) => <ListRow key={code} testID={`language-${code}`} title={LANGUAGES[code].nativeName} selected={i18n.language === code} right={i18n.language === code ? 'check' : null} onPress={() => pick(code)} />)}
          </Rows>
        </Card>
        <Text variant="small" tone="soft">{t('editProfilePage.languageNote')}</Text>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
