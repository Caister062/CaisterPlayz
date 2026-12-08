import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CommunityPoll } from '../services/api';
import { UserProfile } from '../types';
import { COLORS, formatCompactNumber } from '../theme/tokens';

interface Props {
  poll: CommunityPoll | null;
  user: UserProfile | null;
  onVote: (pollId: string, optionId: string) => void;
  onDismiss: () => void;
  onOpenAllPolls: () => void;
}

export function PollPopupCard({
  poll,
  user,
  onVote,
  onDismiss,
  onOpenAllPolls,
}: Props) {
  const slideAnim = useRef(new Animated.Value(40)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!poll) return;
    slideAnim.setValue(32);
    opacityAnim.setValue(0);
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
    ]).start();
  }, [poll?.id, slideAnim, opacityAnim]);

  if (!poll) return null;

  const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          opacity: opacityAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.badge}>
            <Ionicons name="bar-chart" size={11} color="#05070A" />
            <Text style={styles.badgeText}>LIVE POLL</Text>
          </View>
          <Text style={styles.author}>
            @{poll.author.callsign} · {formatCompactNumber(totalVotes)} votes
          </Text>
          <Pressable onPress={onDismiss} style={styles.closeBtn}>
            <Ionicons name="close" size={16} color={COLORS.textMuted} />
          </Pressable>
        </View>

        <Text style={styles.question}>{poll.question}</Text>

        <View style={styles.optionsList}>
          {poll.options.map((opt) => {
            const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
            const voted = Boolean(user && opt.voterIds.includes(user.id));
            return (
              <Pressable
                key={opt.id}
                onPress={() => onVote(poll.id, opt.id)}
                style={({ pressed }) => [
                  styles.optBtn,
                  voted && styles.optBtnVoted,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={[styles.optFill, { width: `${pct}%` }]} />
                <Text style={styles.optLabel} numberOfLines={1}>
                  {voted ? '✓ ' : ''}
                  {opt.label}
                </Text>
                <Text style={styles.optPct}>{pct}%</Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={onOpenAllPolls} style={styles.footerLink}>
          <Text style={styles.footerText}>VIEW ALL POLLS →</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 18,
    bottom: 78,
    width: 340,
    maxWidth: '92%',
    zIndex: 400,
  },
  card: {
    backgroundColor: '#0A1016',
    borderWidth: 1.5,
    borderColor: COLORS.fortnite,
    borderTopWidth: 3,
    padding: 14,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.65,
    shadowRadius: 20,
    elevation: 16,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.fortnite,
    paddingHorizontal: 8,
    paddingVertical: 3,
    transform: [{ skewX: '-10deg' }],
  },
  badgeText: {
    color: '#05070A',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    transform: [{ skewX: '10deg' }],
  },
  author: {
    flex: 1,
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  closeBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  question: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    textAlign: 'center',
  },
  optionsList: {
    gap: 6,
  },
  optBtn: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 11,
    paddingVertical: 9,
    backgroundColor: '#05070A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  optBtnVoted: {
    borderColor: COLORS.fortnite,
  },
  optFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(217, 255, 0, 0.2)',
  },
  optLabel: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    flex: 1,
    zIndex: 2,
  },
  optPct: {
    color: COLORS.fortnite,
    fontSize: 12,
    fontWeight: '900',
    marginLeft: 8,
    zIndex: 2,
  },
  footerLink: {
    alignItems: 'center',
    paddingTop: 2,
  },
  footerText: {
    color: COLORS.fortnite,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
