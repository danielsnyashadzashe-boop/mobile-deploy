import { colors } from '../theme';
/**
 * Shared tip helpers for the CTA app. To a CTA a tip is a tip, whichever QR the
 * customer scanned: one list, one total, one set of statuses. Which QR was used is
 * kept only as a small "via" note.
 *
 *   Tippa QR (Auto, the new lanyard): the customer scans, picks an amount and pays.
 *     Every step is visible, including tips that do not finish.
 *   Netcash QR (Manual, the original lanyard): payments go straight to Netcash. A tip
 *     only appears once the money reaches the Netcash statement.
 */
import type { AttemptStatus, TipAttempt, TipChannel, Transaction } from '../../services/mobileApiService';
import { translate } from '../i18n';

export const LIVE_SITE = 'https://www.tippapaymentsolutions.com';

/** The Tippa link printed on new lanyards. Built here too, in case an older cached profile lacks it. */
export function tipLinkFor(guardPublicId?: string | null, fromServer?: string | null) {
  if (fromServer) return fromServer;
  return guardPublicId ? `${LIVE_SITE}/t/${encodeURIComponent(guardPublicId)}` : null;
}

export type FeedStatus = AttemptStatus | 'UNCONFIRMED';

/** The four groups a CTA sees. Statuses in the same group share a label, colour and filter. */
export type StatusGroup = 'paid' | 'pending' | 'not' | 'failed';

const GROUP_LABEL_KEY = {
  paid: 'activity.status.confirmed',
  pending: 'activity.status.pending',
  not: 'activity.status.notCompleted',
  failed: 'activity.status.failed',
} as const;

/** Translated label of a status group, in the current language. */
export const groupLabel = (g: StatusGroup) => translate(GROUP_LABEL_KEY[g]);

const STATUS_GROUP: Record<FeedStatus, StatusGroup> = {
  SUCCESS: 'paid',
  PENDING: 'pending',
  IN_PROGRESS: 'pending',
  INCOMPLETE: 'not',
  ABANDONED: 'not',
  FAILED: 'failed',
  UNCONFIRMED: 'pending',
};

/** Which group a status belongs to. Use this, not the (translated) label, for logic. */
export const statusGroup = (status: FeedStatus): StatusGroup => STATUS_GROUP[status];

// `label` is a getter so it is always in the current language.
const style = (group: StatusGroup, color: string, bg: string, icon: string) => ({
  group,
  get label() { return groupLabel(group); },
  color,
  bg,
  icon,
});

export const STATUS_STYLE: Record<FeedStatus, { label: string; group: StatusGroup; color: string; bg: string; icon: string }> = {
  SUCCESS: style('paid', colors.successInk, colors.successTint, 'checkmark-circle'),
  PENDING: style('pending', colors.infoInk, colors.infoTint, 'time'),
  IN_PROGRESS: style('pending', colors.infoInk, colors.infoTint, 'time'),
  INCOMPLETE: style('not', colors.warning, colors.warningTint, 'return-down-back'),
  ABANDONED: style('not', colors.warning, colors.warningTint, 'return-down-back'),
  FAILED: style('failed', colors.dangerInk, colors.dangerTint, 'close-circle'),
  UNCONFIRMED: style('pending', colors.infoInk, colors.infoTint, 'time'),
};

export const CHANNEL_STYLE: Record<TipChannel, { label: string; short: string; color: string; bg: string; icon: string }> = {
  TIPPA_QR: { label: 'Tippa QR', short: 'Tippa', color: '#11468F', bg: '#DBEAFE', icon: 'qr-code' },
  NETCASH_QR: { label: 'Netcash QR', short: 'Netcash', color: '#0F172A', bg: '#E2E8F0', icon: 'card' },
  OTHER: {
    get label() { return translate('activity.channel.other'); },
    get short() { return translate('activity.channel.other'); },
    color: '#4B5563', bg: '#F3F4F6', icon: 'swap-horizontal',
  },
};

/** What each label means, shown in the app so nothing is a mystery. */
// `text` is a getter so it is always in the current language.
export const STATUS_HELP: { status: FeedStatus; text: string }[] = [
  { status: 'SUCCESS', get text() { return translate('activity.help.confirmed'); } },
  { status: 'PENDING', get text() { return translate('activity.help.pending'); } },
  { status: 'INCOMPLETE', get text() { return translate('activity.help.notCompleted', { confirmed: groupLabel('paid') }); } },
  { status: 'FAILED', get text() { return translate('activity.help.failed'); } },
];

export interface FeedItem {
  key: string;
  at: string;
  channel: TipChannel;
  status: FeedStatus;
  amount: number | null;
  received: number | null;
  explanation: string;
  attempt?: TipAttempt;
}

/**
 * One list of tip activity from both lanyards, newest first:
 *   - every Tippa QR attempt (paid or not), from tip activity
 *   - every Netcash QR tip from transactions (only paid ones exist there)
 * Tippa QR tips are not taken from transactions too, so nothing appears twice.
 */
export function buildTipFeed(attempts: TipAttempt[], transactions: Transaction[]): FeedItem[] {
  const feed: FeedItem[] = attempts.map(a => ({
    key: `a-${a.id}`,
    at: a.status === 'SUCCESS' && a.paidAt ? a.paidAt : a.startedAt,
    channel: 'TIPPA_QR',
    status: a.status,
    amount: a.amount,
    received: a.received,
    explanation: a.explanation,
    attempt: a,
  }));
  for (const t of transactions) {
    if (t.type?.toUpperCase() !== 'TIP' || t.channel === 'TIPPA_QR') continue;
    const status: FeedStatus = t.status === 'COMPLETED' ? 'SUCCESS' : t.status === 'UNCONFIRMED' ? 'UNCONFIRMED' : t.status === 'FAILED' || t.status === 'REVERSED' ? 'FAILED' : 'PENDING';
    const original = Number((t.metadata as any)?.originalAmount ?? t.amount);
    feed.push({
      key: `t-${t.id}`,
      at: t.createdAt,
      channel: t.channel || 'NETCASH_QR',
      status,
      amount: Number.isFinite(original) ? original : t.amount,
      received: status === 'SUCCESS' ? t.amount : null,
      explanation: t.explanation || (status === 'SUCCESS' ? translate('activity.addedToBalance', { amount: `R${t.amount.toFixed(2)}` }) : t.failureReason || ''),
    });
  }
  return feed.sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime());
}

/** The small grey note under a tip saying which QR the customer scanned. */
export const viaLabel = (channel?: TipChannel | null) =>
  channel === 'TIPPA_QR' ? translate('activity.via', { channel: 'Tippa QR' })
    : channel === 'NETCASH_QR' ? translate('activity.via', { channel: 'Netcash QR' })
    : null;

export const rand = (v: number | null | undefined) => (v == null ? translate('activity.noAmount') : `R${Number(v).toFixed(2)}`);

/** Day and short month ("3 Oct") in the current language; falls back to English if the phone lacks it. */
export function shortDate(d: Date) {
  const opts = { day: 'numeric', month: 'short' } as const;
  try {
    return d.toLocaleDateString(translate('activity.dateLocale'), opts);
  } catch {
    return d.toLocaleDateString('en-ZA', opts);
  }
}

/** "Just now", "12 min ago", "Today 14:05", "Yesterday 09:30", "3 Oct 16:20" */
export function when(iso: string) {
  const d = new Date(iso);
  const mins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (mins < 1) return translate('activity.when.justNow');
  if (mins < 60) return translate(mins === 1 ? 'activity.when.minAgo.one' : 'activity.when.minAgo.other', { n: mins });
  const time = d.toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' });
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return translate('activity.when.today', { time });
  if (d.toDateString() === yesterday.toDateString()) return translate('activity.when.yesterday', { time });
  return translate('activity.when.date', { date: shortDate(d), time });
}

/** Local calendar date as YYYY-MM-DD (the phone's own day, not UTC). */
export const localDay = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Getters so each label is always in the current language.
export const STEP_LABEL: Record<string, string> = {
  get OPENED() { return translate('activity.step.opened'); },
  get AMOUNT_CHOSEN() { return translate('activity.step.amountChosen'); },
  get PAY_PRESSED() { return translate('activity.step.payPressed'); },
  get PAY_ERROR() { return translate('activity.step.payError'); },
  get PAGE_HIDDEN() { return translate('activity.step.pageHidden'); },
  get PAGE_VISIBLE() { return translate('activity.step.pageVisible'); },
  get RETURNED_FROM_NETCASH() { return translate('activity.step.returnedFromNetcash'); },
  get NETCASH_ACCEPTED() { return translate('activity.step.netcashAccepted'); },
  get NETCASH_DECLINED() { return translate('activity.step.netcashDeclined'); },
};
