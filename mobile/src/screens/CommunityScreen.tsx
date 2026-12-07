import React, { useEffect, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  api,
  CommunityPoll,
  GlobalAnnouncement,
  GlobalChatMessage,
} from '../services/api';
import { UserProfile } from '../types';
import { isAdminCallsign } from '../utils/moderation';
import { COLORS, formatCompactNumber, formatRelativeTime } from '../theme/tokens';

interface Props {
  user: UserProfile | null;
  announcement: GlobalAnnouncement | null;
  initialTab?: 'chat' | 'polls' | 'admin';
  onAnnouncementChanged: (a: GlobalAnnouncement | null) => void;
  onRequireAuth: () => void;
}

export function CommunityScreen({
  user,
  announcement,
  initialTab = 'chat',
  onAnnouncementChanged,
  onRequireAuth,
}: Props) {
  const [subTab, setSubTab] = useState<'chat' | 'polls' | 'admin'>(initialTab);

  useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);
  const [messages, setMessages] = useState<GlobalChatMessage[]>([]);
  const [polls, setPolls] = useState<CommunityPoll[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [replyTo, setReplyTo] = useState<GlobalChatMessage | null>(null);
  const [error, setError] = useState<string | null>(null);

  // New poll state
  const [pollQ, setPollQ] = useState('');
  const [opt1, setOpt1] = useState('');
  const [opt2, setOpt2] = useState('');
  const [opt3, setOpt3] = useState('');

  // Admin (@caister_fn) announcement input
  const [announceInput, setAnnounceInput] = useState('');
  const [adminStatus, setAdminStatus] = useState<string | null>(null);

  const isAdmin = isAdminCallsign(user?.callsign);

  const refresh = async () => {
    const res = await api.getCommunity();
    onAnnouncementChanged(res.announcement);
    setMessages(res.messages);
    setPolls(res.polls);
  };

  useEffect(() => {
    refresh();
  }, [user]);

  const handleSendChat = async () => {
    if (!user) return onRequireAuth();
    setError(null);
    try {
      const res = await api.sendGlobalChat(chatInput, replyTo?.id || null);
      setMessages((prev) => [...prev, res.message]);
      setChatInput('');
      setReplyTo(null);
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleDeleteChat = async (id: string) => {
    try {
      await api.deleteGlobalChat(id);
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleCreatePoll = async () => {
    if (!user) return onRequireAuth();
    setError(null);
    try {
      const res = await api.createPoll(pollQ, [opt1, opt2, opt3]);
      setPolls((prev) => [res.poll, ...prev]);
      setPollQ('');
      setOpt1('');
      setOpt2('');
      setOpt3('');
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleVote = async (pollId: string, optionId: string) => {
    if (!user) return onRequireAuth();
    setError(null);
    try {
      const res = await api.votePoll(pollId, optionId);
      setPolls((prev) => prev.map((p) => (p.id === pollId ? res.poll : p)));
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleDeletePoll = async (pollId: string) => {
    try {
      await api.deletePoll(pollId);
      setPolls((prev) => prev.filter((p) => p.id !== pollId));
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleSendAnnouncement = async () => {
    setError(null);
    setAdminStatus(null);
    try {
      const res = await api.setGlobalAnnouncement(announceInput);
      onAnnouncementChanged(res.announcement);
      setAnnounceInput('');
      setAdminStatus('Global announcement is now live for every player!');
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  const handleClearAnnouncement = async () => {
    setError(null);
    try {
      await api.clearGlobalAnnouncement();
      onAnnouncementChanged(null);
      setAdminStatus('Global announcement cleared.');
    } catch (err: unknown) {
      setError((err as Error).message);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#08101E', '#030407']} style={StyleSheet.absoluteFill} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>FAMILY-FRIENDLY · NO SWEARING ALLOWED</Text>
          <Text style={styles.heading}>CHAT & POLLS</Text>
        </View>

        {/* Sub-Tabs (Admin tab ONLY visible to @caister_fn!) */}
        <View style={styles.tabs}>
          <Pressable
            onPress={() => setSubTab('chat')}
            style={[styles.tab, subTab === 'chat' && styles.tabActive]}
          >
            <Text style={[styles.tabText, subTab === 'chat' && styles.tabTextActive]}>
              GLOBAL CHAT ({formatCompactNumber(messages.length)})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setSubTab('polls')}
            style={[styles.tab, subTab === 'polls' && styles.tabActive]}
          >
            <Text style={[styles.tabText, subTab === 'polls' && styles.tabTextActive]}>
              POLLS ({formatCompactNumber(polls.length)})
            </Text>
          </Pressable>
          {isAdmin && (
            <Pressable
              onPress={() => setSubTab('admin')}
              style={[styles.tab, subTab === 'admin' && styles.tabAdminActive]}
            >
              <Text style={[styles.tabText, subTab === 'admin' && { color: '#030407' }]}>
                ADMIN
              </Text>
            </Pressable>
          )}
        </View>

        {error && (
          <View style={styles.errorBox}>
            <Ionicons name="shield-outline" size={16} color={COLORS.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* GLOBAL CHAT */}
        {subTab === 'chat' && (
          <>
            {announcement && (
              <View style={styles.announceCard}>
                <View style={styles.announceBadge}>
                  <Ionicons name="megaphone" size={12} color="#030407" />
                  <Text style={styles.announceBadgeText}>
                    GLOBAL ANNOUNCEMENT BY @{announcement.authorCallsign}
                  </Text>
                </View>
                <Text style={styles.announceMsg}>{announcement.message}</Text>
              </View>
            )}

            <View style={styles.card}>
              {replyTo && (
                <View style={styles.replyBanner}>
                  <Text style={styles.replyText} numberOfLines={1}>
                    Replying to @{replyTo.author.callsign}: "{replyTo.body}"
                  </Text>
                  <Pressable onPress={() => setReplyTo(null)}>
                    <Ionicons name="close" size={16} color={COLORS.textMuted} />
                  </Pressable>
                </View>
              )}
              <View style={styles.inputRow}>
                <TextInput
                  style={styles.input}
                  value={chatInput}
                  onChangeText={setChatInput}
                  placeholder="Talk to everyone or reply to anyone..."
                  placeholderTextColor={COLORS.textDim}
                  onSubmitEditing={handleSendChat}
                />
                <Pressable onPress={handleSendChat} style={styles.sendBtn}>
                  <Ionicons name="send" size={16} color="#030407" />
                </Pressable>
              </View>
            </View>

            {messages.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.muted}>No chat messages yet. Say hi to everyone!</Text>
              </View>
            ) : (
              messages
                .slice()
                .reverse()
                .map((m) => (
                  <View key={m.id} style={styles.msgCard}>
                    <View style={styles.msgTop}>
                      <View style={styles.authorRow}>
                        <Text style={styles.msgAuthor}>
                          {m.author.displayName} @{m.author.callsign}
                        </Text>
                        {m.author.isAdmin && (
                          <View style={styles.adminPill}>
                            <Text style={styles.adminPillText}>ADMIN</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.msgTime}>{formatRelativeTime(m.createdAt)}</Text>
                    </View>
                    {m.replyTo && (
                      <View style={styles.quoteBox}>
                        <Text style={styles.quoteText} numberOfLines={1}>
                          ↩ @{m.replyTo.callsign}: {m.replyTo.body}
                        </Text>
                      </View>
                    )}
                    <Text style={styles.msgBody}>{m.body}</Text>
                    <View style={styles.msgActions}>
                      <Pressable onPress={() => setReplyTo(m)} style={styles.smallAction}>
                        <Ionicons name="arrow-undo-outline" size={13} color={COLORS.fortnite} />
                        <Text style={[styles.smallActionText, { color: COLORS.fortnite }]}>
                          REPLY
                        </Text>
                      </Pressable>
                      {(isAdmin || user?.id === m.author.id) && (
                        <Pressable
                          onPress={() => handleDeleteChat(m.id)}
                          style={styles.smallAction}
                        >
                          <Ionicons name="trash-outline" size={13} color={COLORS.danger} />
                          <Text style={[styles.smallActionText, { color: COLORS.danger }]}>
                            DELETE
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                ))
            )}
          </>
        )}

        {/* LIVE POLLS (Everyone can create & vote!) */}
        {subTab === 'polls' && (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>CREATE A POLL</Text>
              <TextInput
                style={styles.input}
                value={pollQ}
                onChangeText={setPollQ}
                placeholder="Ask anything (e.g. Best Fortnite Chapter?)"
                placeholderTextColor={COLORS.textDim}
              />
              <TextInput
                style={styles.input}
                value={opt1}
                onChangeText={setOpt1}
                placeholder="Option 1"
                placeholderTextColor={COLORS.textDim}
              />
              <TextInput
                style={styles.input}
                value={opt2}
                onChangeText={setOpt2}
                placeholder="Option 2"
                placeholderTextColor={COLORS.textDim}
              />
              <TextInput
                style={styles.input}
                value={opt3}
                onChangeText={setOpt3}
                placeholder="Option 3 (optional)"
                placeholderTextColor={COLORS.textDim}
              />
              <Pressable onPress={handleCreatePoll} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>POST POLL</Text>
              </Pressable>
            </View>

            {polls.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.muted}>No polls yet. Create the first one above!</Text>
              </View>
            ) : (
              polls.map((poll) => {
                const totalVotes = poll.options.reduce((sum, o) => sum + o.voterIds.length, 0);
                return (
                  <View key={poll.id} style={styles.card}>
                    <View style={styles.msgTop}>
                      <Text style={styles.pollQ}>{poll.question}</Text>
                      {(isAdmin || user?.id === poll.author.id) && (
                        <Pressable onPress={() => handleDeletePoll(poll.id)}>
                          <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                        </Pressable>
                      )}
                    </View>
                    <Text style={styles.muted}>
                      by @{poll.author.callsign} · {formatCompactNumber(totalVotes)} votes
                    </Text>
                    <View style={{ gap: 8, marginTop: 4 }}>
                      {poll.options.map((opt) => {
                        const pct = totalVotes > 0 ? Math.round((opt.voterIds.length / totalVotes) * 100) : 0;
                        const voted = Boolean(user && opt.voterIds.includes(user.id));
                        return (
                          <Pressable
                            key={opt.id}
                            onPress={() => handleVote(poll.id, opt.id)}
                            style={[styles.pollOpt, voted && styles.pollOptVoted]}
                          >
                            <View style={[styles.pollBar, { width: `${pct}%` }]} />
                            <Text style={styles.pollOptText}>{opt.label}</Text>
                            <Text style={styles.pollPct}>
                              {pct}% ({formatCompactNumber(opt.voterIds.length)})
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })
            )}
          </>
        )}

        {/* ADMIN PANEL — EXCLUSIVELY FOR @caister_fn */}
        {subTab === 'admin' && isAdmin && (
          <View style={[styles.card, { borderColor: COLORS.fortnite }]}>
            <Text style={[styles.sectionTitle, { color: COLORS.fortnite }]}>
              ADMIN PANEL (@caister_fn)
            </Text>
            <Text style={styles.muted}>
              Send a Global Announcement that every player sees at the top of CaisterPlayz (e.g. "Hey Chat").
            </Text>
            <TextInput
              style={styles.input}
              value={announceInput}
              onChangeText={setAnnounceInput}
              placeholder="e.g. Hey Chat! Live event starts in 10 mins!"
              placeholderTextColor={COLORS.textDim}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable onPress={handleSendAnnouncement} style={[styles.primaryBtn, { flex: 1 }]}>
                <Text style={styles.primaryBtnText}>SEND GLOBAL ANNOUNCE</Text>
              </Pressable>
              {announcement && (
                <Pressable onPress={handleClearAnnouncement} style={styles.clearBtn}>
                  <Text style={styles.clearBtnText}>CLEAR</Text>
                </Pressable>
              )}
            </View>
            {adminStatus && <Text style={styles.statusOk}>{adminStatus}</Text>}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 120,
    gap: 12,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  header: { gap: 2 },
  eyebrow: { color: COLORS.fortnite, fontSize: 10, fontWeight: '900', letterSpacing: 1.4 },
  heading: { color: '#FFF', fontSize: 25, fontWeight: '900', fontStyle: 'italic' },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    transform: [{ skewX: '-8deg' }],
  },
  tabActive: { borderColor: COLORS.fortnite, backgroundColor: COLORS.fortniteGlow },
  tabAdminActive: { borderColor: COLORS.fortnite, backgroundColor: COLORS.fortnite },
  tabText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    transform: [{ skewX: '8deg' }],
  },
  tabTextActive: { color: COLORS.fortnite },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: 'rgba(255,42,75,0.14)',
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  errorText: { color: COLORS.danger, fontSize: 12, fontWeight: '700', flex: 1 },
  announceCard: {
    padding: 14,
    backgroundColor: 'rgba(217,255,0,0.12)',
    borderWidth: 1.5,
    borderColor: COLORS.fortnite,
    gap: 6,
  },
  announceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.fortnite,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  announceBadgeText: { color: '#030407', fontSize: 9, fontWeight: '900', letterSpacing: 0.8 },
  announceMsg: { color: '#FFF', fontSize: 15, fontWeight: '900' },
  card: {
    padding: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  sectionTitle: { color: '#FFF', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 8,
    backgroundColor: COLORS.bgDeep,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.fortnite,
  },
  replyText: { color: COLORS.textMuted, fontSize: 11, flex: 1 },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFF',
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    backgroundColor: COLORS.fortnite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    padding: 24,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  muted: { color: COLORS.textMuted, fontSize: 12 },
  msgCard: {
    padding: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 6,
  },
  msgTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  msgAuthor: { color: '#FFF', fontSize: 12, fontWeight: '900' },
  adminPill: { backgroundColor: COLORS.fortnite, paddingHorizontal: 6, paddingVertical: 1 },
  adminPillText: { color: '#030407', fontSize: 9, fontWeight: '900' },
  msgTime: { color: COLORS.textDim, fontSize: 10, fontWeight: '700' },
  quoteBox: {
    paddingLeft: 8,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.fortniteAlt,
  },
  quoteText: { color: COLORS.textMuted, fontSize: 11, fontStyle: 'italic' },
  msgBody: { color: '#E2E8F0', fontSize: 14, lineHeight: 20 },
  msgActions: { flexDirection: 'row', gap: 14, marginTop: 2 },
  smallAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  smallActionText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  primaryBtn: {
    backgroundColor: COLORS.fortnite,
    paddingVertical: 12,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#030407', fontSize: 12, fontWeight: '900', letterSpacing: 0.9 },
  clearBtn: {
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: 'rgba(255,42,75,0.18)',
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  clearBtnText: { color: COLORS.danger, fontSize: 11, fontWeight: '900' },
  statusOk: { color: COLORS.liveGreen, fontSize: 12, fontWeight: '700' },
  pollQ: { color: '#FFF', fontSize: 16, fontWeight: '900', flex: 1 },
  pollOpt: {
    position: 'relative',
    overflow: 'hidden',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pollOptVoted: { borderColor: COLORS.fortnite },
  pollBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(217, 255, 0, 0.18)',
  },
  pollOptText: { color: '#FFF', fontSize: 13, fontWeight: '800', zIndex: 2 },
  pollPct: { color: COLORS.fortnite, fontSize: 12, fontWeight: '900', zIndex: 2 },
});
