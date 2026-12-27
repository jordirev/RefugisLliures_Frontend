import React, { useId, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Avatar, Caret, Card, Column, EmptyState, Fold, IconButton, Press, Row, Skeleton, SubmitError, Text, TextAction, breakpoints, layout, radius, shadows, spacing, typography, usePullToReload, useScreenBlocked, useScreenInsets, useSnackbar, useSubmitOwner, themed, useColors, useThemed } from '../../../design-system';
import { useCreateAnswer, useCreateDoubt, useDeleteAnswer, useDeleteDoubt, useDoubts } from '../../../hooks/useDoubtsQuery';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Answer, Doubt } from '../../../models';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { formatRelative } from '../../../utils/dates';
import { ErrorState } from '../../shared/ErrorState';
import { useReload } from '../../shared/useReload';
import { sendOrQueue } from '../../shared/sendOrQueue';
import { useAuthor } from '../../shared/useAuthor';
import { UnsentCards } from '../../shared/UnsentCards';
import { useQueuedText, useUnsent } from '../../shared/useUnsent';
import { useUndoableRemoval } from '../../shared/useUndoableRemoval';
import { AuthorLine, MenuFold, useContentMenu } from './ContentCard';

const MESSAGE_MAX = 1000;

function AnswerRow({ answer, doubtId, refugeId }: { answer: Answer; doubtId: string; refugeId: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { isMe, name, avatar } = useAuthor(answer.creator_uid);
  const isAdmin = useIsAdmin();
  const { remove } = useUndoableRemoval();
  const { mutateAsync: deleteAnswer } = useDeleteAnswer();
  const menu = useContentMenu('answer', answer.id, refugeId, answer.creator_uid, []);
  const report = menu.direct ?? menu.rows[0];
  return (
    <Row gap={spacing.s12} align="flex-start" style={styles.answer}>
      <Avatar {...avatar} size={32} />
      <Column flex={1} gap={3}>
        <Text><Text weight="semibold">{name}</Text> <Text variant="small" tone="soft">{formatRelative(answer.created_at, i18n.language, t)}</Text></Text>
        <Text>{answer.message}</Text>
      </Column>
      {report ? <IconButton testID={report.testID} icon="flag" iconSize={18} color={colors.textSoft} label={report.label} style={styles.answerAction} onPress={report.onPress} /> : null}
      {isMe || isAdmin ? <IconButton testID={`delete-${answer.id}`} icon="trash" iconSize={18} color={colors.textSoft} label={t('doubt.deleteAnswer')} style={styles.answerAction} onPress={() => remove(answer.id, t('doubt.answerDeleted'), () => deleteAnswer({ doubtId, answerId: answer.id, refugeId }))} /> : null}
    </Row>
  );
}

function DoubtCard({ doubt, refugeId, onReply }: { doubt: Doubt; refugeId: string; onReply: (doubt: Doubt) => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { hidden, remove } = useUndoableRemoval();
  const { mutateAsync: deleteDoubt } = useDeleteDoubt();
  const menu = useContentMenu('doubt', doubt.id, refugeId, doubt.creator_uid, [
    { icon: 'trash', label: t('doubt.options'), danger: true, testID: `delete-${doubt.id}`, onPress: () => remove(doubt.id, t('doubt.deleted'), () => deleteDoubt({ doubtId: doubt.id, refugeId })) },
  ]);
  const answers = (doubt.answers ?? []).filter((answer) => !hidden.has(answer.id));
  return (
    <Card>
      <Column gap={spacing.s10} style={styles.question}>
        <AuthorLine uid={doubt.creator_uid} size={40} when={formatRelative(doubt.created_at, i18n.language, t)} menu={menu} open={menuOpen} onToggle={() => setMenuOpen(!menuOpen)} menuLabel={t('doubt.options')} />
        <Text weight="medium" style={styles.message}>{doubt.message}</Text>
      </Column>
      <Row gap={spacing.s4} style={answers.length ? styles.actions : styles.onlyReply}>
        {answers.length ? (
          <Press testID={`answers-${doubt.id}`} accessibilityState={{ expanded: open }} accessibilityLabel={t('doubt.answers', { count: answers.length })} onPress={() => setOpen(!open)} style={styles.toggle}>
            <Text variant="small" weight="semibold" tone="brand">{t('doubt.answers', { count: answers.length })}</Text>
            <Caret open={open} size={16} color={colors.brandText} />
          </Press>
        ) : null}
        <View style={styles.reply}><TextAction testID={`reply-${doubt.id}`} label={t('doubt.reply')} onPress={() => onReply(doubt)} /></View>
      </Row>
      {answers.length ? (
        <Fold open={open}>
          <View style={styles.answers}>{answers.map((answer) => <AnswerRow key={answer.id} answer={answer} doubtId={doubt.id} refugeId={refugeId} />)}</View>
        </Fold>
      ) : null}
      <MenuFold menu={menu} open={menuOpen} />
    </Card>
  );
}

const Gap = () => {
  const styles = useThemed(sheet);
  return <View style={styles.gap} />;
};

export function DoubtsSection({ refugeId }: { refugeId: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { bottom } = useScreenInsets();
  const { show } = useSnackbar();
  const queuedText = useQueuedText();
  const pending = useUnsent((job) => (job.kind === 'doubt' || job.kind === 'answer') && job.refugeId === refugeId);
  const { data, isLoading, isError, refetch } = useDoubts(refugeId);
  const refreshControl = usePullToReload(useReload(['doubts', 'refuge', refugeId]));
  const { hidden } = useUndoableRemoval();
  const { mutateAsync: createDoubt } = useCreateDoubt();
  const { mutateAsync: createAnswer } = useCreateAnswer();
  const sendId = useId();
  const { run, isBusy } = useSubmitOwner(sendId);
  const blocked = useScreenBlocked();
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Doubt | null>(null);
  const { name: replyName } = useAuthor(replyTo?.creator_uid);
  const message = text.trim();

  const send = () => {
    if (!message) return;
    let result: 'sent' | 'queued' = 'sent';
    run(sendId, async () => {
      result = replyTo
        ? await sendOrQueue({ kind: 'answer', refugeId, doubtId: replyTo.id, message }, () => createAnswer({ doubtId: replyTo.id, refugeId, request: { message } }))
        : await sendOrQueue({ kind: 'doubt', refugeId, message }, () => createDoubt({ refuge_id: refugeId, message }));
    }, {
      errorText: (error) => getContentErrorMessage(error, t, 'ds.submitFailed').message,
      onDone: () => {
        setText('');
        setReplyTo(null);
        if (result === 'queued') show(queuedText);
      },
    });
  };
  const reply = (doubt: Doubt) => {
    setReplyTo(doubt);
    input.current?.focus();
  };

  const doubts = (data ?? []).filter((item) => !hidden.has(item.id));
  const { width } = useWindowDimensions();
  const placeholder = replyTo ? t('doubt.replyTo', { name: replyName }) : t('doubt.ask');
  return (
    <View style={styles.flex}>
      {isError && !data && !pending.length ? <ErrorState title={t('state.errorGeneric')} onRetry={refetch} /> : isLoading ? (
        <Column gap={spacing.s10} flex={1} style={styles.list}><Skeleton width="100%" height={170} rounded={radius.card} /><Skeleton width="100%" height={140} rounded={radius.card} /></Column>
      ) : (
        <FlatList testID="doubt-list" refreshControl={refreshControl} style={styles.flex} data={doubts} keyExtractor={(item) => item.id} renderItem={({ item }) => <DoubtCard doubt={item} refugeId={refugeId} onReply={reply} />} ItemSeparatorComponent={Gap} ListHeaderComponent={pending.length ? <View style={styles.pending}><UnsentCards atRefuge items={pending} /></View> : null} ListEmptyComponent={pending.length ? null : <EmptyState icon={{ name: 'chat', tone: 'accent' }} title={t('doubt.emptyTitle')} text={t('doubt.emptyText')} />} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} />
      )}
      <Column gap={spacing.s8} style={[styles.composer, { paddingBottom: bottom - 2 }]}>
        <SubmitError />
        <Row gap={spacing.s6} style={styles.box}>
          {replyTo ? <IconButton testID="cancel-reply" icon="close" iconSize={18} color={colors.textSoft} label={t('doubt.cancelReply')} onPress={() => setReplyTo(null)} style={styles.cancel} /> : null}
          <TextInput ref={input} testID="doubt-input" value={text} onChangeText={setText} editable={!blocked} multiline {...ONE_ROW} maxLength={MESSAGE_MAX} placeholder={placeholder} placeholderTextColor={colors.textSoft} accessibilityLabel={replyTo ? placeholder : t('doubt.askLabel')} maxFontSizeMultiplier={1.4} style={[styles.input, width < breakpoints.compact ? styles.inputCompact : null]} />
          <IconButton testID="doubt-send" icon="arrowUp" look="solid" strokeWidth={2.2} label={t('doubt.send')} busy={isBusy} disabled={!message} onPress={send} />
        </Row>
      </Column>
    </View>
  );
}

// Al web, un quadre de diverses línies en fa dues d'entrada
const ONE_ROW = Platform.OS === 'web' ? { rows: 1 } : null;

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  list: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingTop: spacing.s16, paddingHorizontal: layout.gutter, paddingBottom: spacing.s12 },
  gap: { height: spacing.s10 },
  pending: { marginBottom: spacing.s10 },
  question: { paddingTop: spacing.s16, paddingHorizontal: spacing.s16, paddingBottom: spacing.s12 },
  message: { lineHeight: 24 },
  actions: { paddingHorizontal: spacing.s16, paddingBottom: spacing.s14 },
  onlyReply: { paddingLeft: 2, paddingRight: spacing.s12, paddingBottom: spacing.s8, marginTop: -8 },
  toggle: { minHeight: layout.touch, flexDirection: 'row', alignItems: 'center', gap: spacing.s6, paddingHorizontal: spacing.s14, borderRadius: radius.pill, backgroundColor: colors.surfaceAccent },
  reply: { paddingHorizontal: spacing.s14 },
  answers: { paddingTop: spacing.s4, paddingBottom: spacing.s8, borderTopWidth: 1, borderTopColor: colors.line },
  answer: { paddingVertical: spacing.s12, paddingHorizontal: spacing.s16 },
  answerAction: { marginVertical: -10, marginRight: -12 },
  composer: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingTop: spacing.s8, paddingHorizontal: layout.gutter },
  box: { minHeight: 54, paddingVertical: 4, paddingRight: 4, paddingLeft: 19, borderRadius: 27, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, boxShadow: shadows.low },
  cancel: { marginLeft: -15 },
  inputCompact: { fontSize: typography.small.fontSize },
  input: { ...typography.body, lineHeight: 20, flex: 1, minWidth: 0, minHeight: 44, maxHeight: 120, paddingTop: 12, paddingBottom: 12, color: colors.text, outlineStyle: 'none' } as any,
}));
