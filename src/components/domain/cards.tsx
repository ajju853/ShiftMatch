import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Avatar, Badge, MatchScoreBadge, StatusBadge, VerifiedBadge } from '../ui/Badge';
import { colors, discover, spacing, typography } from '../../constants/theme';
import { Candidate, Match, Shift } from '../../types/api';
import { formatINR, formatShiftDate, formatTimeRange } from '../../utils/format';
import { CATEGORY_LABEL, MATCH_STATUS, SHIFT_STATUS } from '../../utils/status';
import { createShadow } from '../../utils/platform';

const MetaRow: React.FC<{ icon: string; text: string }> = ({ icon, text }) => (
  <View style={styles.metaRow}>
    <Ionicons name={icon} size={15} color={colors.textTertiary} />
    <Text style={styles.metaText}>{text}</Text>
  </View>
);

interface ShiftCardProps {
  shift: Shift;
  onPress?: () => void;
  footer?: React.ReactNode;
  showStatus?: boolean;
}

/** Premium shift card (list + home). Pay, date/time IST, area, spots, skills. */
export const ShiftCard: React.FC<ShiftCardProps> = ({ shift, onPress, footer, showStatus }) => {
  const spotsLeft = Math.max(shift.slots - shift.slots_filled, 0);
  const employer = shift.employer_business_name || shift.employer_name || 'Employer';
  const content = (
    <View style={styles.card}>
      <View
        style={[
          styles.accentStrip,
          { backgroundColor: discover.categoryArt[shift.category].vivid },
        ]}
      />
      <View style={styles.cardTop}>
        <Avatar name={employer} photoUrl={shift.employer_photo_url} size={44} />
        <View style={styles.cardTopText}>
          <Text style={styles.title} numberOfLines={2}>
            {shift.title}
          </Text>
          <View style={styles.employerRow}>
            <Text style={styles.employer} numberOfLines={1}>
              {employer}
            </Text>
            {shift.employer_is_verified ? <VerifiedBadge /> : null}
          </View>
        </View>
        <View style={styles.payBlock}>
          <Text style={styles.pay}>{formatINR(shift.pay_inr)}</Text>
          <Text style={styles.payUnit}>per shift</Text>
        </View>
      </View>

      <View style={styles.badgeRow}>
        {shift.score != null ? <MatchScoreBadge score={shift.score} /> : null}
        <Badge label={CATEGORY_LABEL[shift.category]} />
        {showStatus ? <StatusBadge meta={SHIFT_STATUS[shift.status]} /> : null}
        <Badge
          label={spotsLeft > 0 ? `${spotsLeft} spot${spotsLeft === 1 ? '' : 's'} baki` : 'Slots full'}
          tone={spotsLeft > 0 ? 'success' : 'warning'}
        />
      </View>

      <MetaRow
        icon="calendar-outline"
        text={`${formatShiftDate(shift.date)} · ${formatTimeRange(shift.start_time, shift.end_time)}`}
      />
      <MetaRow
        icon="location-outline"
        text={
          shift.distance_km != null
            ? `~${shift.distance_km} km · ${shift.area}, ${shift.city}`
            : `${shift.area}, ${shift.city}`
        }
      />
      {shift.language ? <MetaRow icon="chatbubbles-outline" text={`Language: ${shift.language}`} /> : null}

      {shift.required_skills.length > 0 ? (
        <View style={styles.skillRow}>
          {shift.required_skills.slice(0, 3).map(skill => (
            <Badge key={skill} label={skill} />
          ))}
          {shift.required_skills.length > 3 ? (
            <Badge label={`+${shift.required_skills.length - 3}`} />
          ) : null}
        </View>
      ) : null}
    </View>
  );
  if (!onPress) {
    return (
      <View>
        {content}
        {footer ? <View style={styles.footerWrap}>{footer}</View> : null}
      </View>
    );
  }
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${shift.title}, ${employer}, ${formatINR(shift.pay_inr)} per shift, ${formatShiftDate(shift.date)}`}
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}>
        {content}
      </Pressable>
      {footer ? <View style={styles.footerWrap}>{footer}</View> : null}
    </View>
  );
};

interface CandidateCardProps {
  candidate: Candidate;
  footer?: React.ReactNode;
}

/** Employer view of a worker BEFORE acceptance — public profile only.
 *  No phone, no expected rate (WorkerPublic type makes leaks impossible). */
export const CandidateCard: React.FC<CandidateCardProps> = ({ candidate, footer }) => {
  const w = candidate.worker;
  return (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Avatar name={w.name} photoUrl={w.photo_url} size={48} />
        <View style={styles.cardTopText}>
          <Text style={styles.title} numberOfLines={1}>
            {w.name || 'Worker'}
            {candidate.super_like ? '  · Super like' : ''}
          </Text>
          <Text style={styles.employer}>
            {[
              w.area,
              w.rating_count > 0 ? `Rating ${w.rating_avg?.toFixed(1)} (${w.rating_count})` : 'Naya worker',
              w.show_up_rate != null ? `Show-up ${Math.round(w.show_up_rate * 100)}%` : null,
              w.shifts_completed > 0 ? `${w.shifts_completed} shifts complete` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <MatchScoreBadge score={candidate.score} />
      </View>
      {w.skills.length > 0 ? (
        <View style={styles.skillRow}>
          {w.skills.slice(0, 4).map(skill => (
            <Badge key={skill} label={skill} />
          ))}
        </View>
      ) : null}
      {w.languages.length > 0 ? (
        <MetaRow icon="chatbubbles-outline" text={w.languages.join(', ')} />
      ) : null}
      <StatusBadge meta={MATCH_STATUS[candidate.status]} />
      {footer}
    </View>
  );
};

interface MatchCardProps {
  match: Match;
  counterpartLabel: string;
  onPress?: () => void;
  footer?: React.ReactNode;
}

/** Application/booking card. Status hint makes match != booking explicit. */
export const MatchCard: React.FC<MatchCardProps> = ({ match, counterpartLabel, onPress, footer }) => {
  const shift = match.shift;
  const meta = MATCH_STATUS[match.status];
  const content = (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Avatar name={counterpartLabel} photoUrl={match.counterpart_photo_url} size={44} />
        <View style={styles.cardTopText}>
          <Text style={styles.title} numberOfLines={1}>
            {shift?.title || 'Shift'}
          </Text>
          <Text style={styles.employer} numberOfLines={1}>
            {counterpartLabel}
          </Text>
        </View>
        {match.unread_count > 0 ? (
          <Badge label={`${match.unread_count} naye message`} tone="primary" icon="chatbubbles" />
        ) : null}
      </View>
      <View style={styles.badgeRow}>
        <StatusBadge meta={meta} />
        {match.status === 'standby' && match.standby_position ? (
          <Badge label={`Standby #${match.standby_position}`} tone="accent" />
        ) : null}
        {match.super_like ? <Badge label="Super like" tone="accent" icon="star" /> : null}
      </View>
      {shift ? (
        <>
          <MetaRow
            icon="calendar-outline"
            text={`${formatShiftDate(shift.date)} · ${formatTimeRange(shift.start_time, shift.end_time)}`}
          />
          <MetaRow
            icon="location-outline"
            text={`${shift.area}, ${shift.city} · ${formatINR(shift.pay_inr)}`}
          />
        </>
      ) : null}
      {match.checked_in_at ? (
        <Badge
          label={match.checked_out_at ? 'Check-out ho gaya' : 'Check-in ho gaya'}
          tone="success"
          icon="checkmark-circle"
        />
      ) : null}
      <Text style={styles.hint}>{meta.hint}</Text>
    </View>
  );
  if (!onPress) {
    return (
      <View>
        {content}
        {footer ? <View style={styles.footerWrap}>{footer}</View> : null}
      </View>
    );
  }
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${shift?.title || 'Shift'}, status ${meta.label}`}
        onPress={onPress}
        style={({ pressed }) => pressed && styles.pressed}>
        {content}
      </Pressable>
      {footer ? <View style={styles.footerWrap}>{footer}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15,42,92,0.08)',
    padding: spacing[5],
    gap: spacing[2],
    ...createShadow(5, 0.07, 20, 3),
  },
  accentStrip: {
    height: 5,
    borderRadius: 999,
    marginHorizontal: -spacing[2],
    marginTop: -spacing[2],
    marginBottom: spacing[2],
  },
  footerWrap: { marginTop: spacing[2] },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3] },
  cardTopText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, color: colors.textPrimary },
  employerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
  employer: { ...typography.body, color: colors.textSecondary },
  payBlock: { alignItems: 'flex-end' },
  pay: { fontSize: 20, fontWeight: '800', letterSpacing: -0.4, color: colors.primary },
  payUnit: { ...typography.bodySmall, color: colors.textTertiary },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { ...typography.body, color: colors.textSecondary, flexShrink: 1 },
  skillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  hint: { ...typography.bodySmall, color: colors.textSecondary },
  pressed: { opacity: 0.85 },
});
