import type { MediaReportReason } from '../../models';

export const COMMON_REASONS: readonly MediaReportReason[] = ['misleading_irrelevant', 'my_image', 'intellectual_property', 'violence_gore', 'hate_speech', 'fraud_scam_spam'];
export const MORE_REASONS: readonly MediaReportReason[] = [
  'sexual_nonconsensual', 'privacy_personal_data', 'harassment_bullying', 'child_sexual_abuse', 'child_endangerment', 'terrorism_extremism', 'animal_cruelty', 'self_harm', 'illegal_goods', 'other',
];

export const TEXT_COMMON_REASONS: readonly MediaReportReason[] = ['misleading_irrelevant', 'fraud_scam_spam', 'hate_speech', 'harassment_bullying', 'privacy_personal_data'];
export const TEXT_MORE_REASONS: readonly MediaReportReason[] = [...COMMON_REASONS, ...MORE_REASONS].filter((reason) => reason !== 'my_image' && !TEXT_COMMON_REASONS.includes(reason));

const TEXT_LABELS: Partial<Record<string, string>> = {
  misleading_irrelevant: 'report.textReasons.misleading_irrelevant',
  privacy_personal_data: 'report.textReasons.privacy_personal_data',
  intellectual_property: 'report.textReasons.intellectual_property',
};
export const reasonKey = (reason: string, about: 'photo' | 'text') => (about === 'text' && TEXT_LABELS[reason]) || `report.reasons.${reason}`;
