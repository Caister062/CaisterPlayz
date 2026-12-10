import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { UserProfile } from '../types';
import { COLORS, formatCompactNumber } from '../theme/tokens';
import { containsProfanity } from '../utils/moderation';

interface LiveStreamRoom {
  id: string;
  hostId: string;
  hostCallsign: string;
  hostDisplayName: string;
  title: string;
  game: 'Fortnite' | 'Roblox';
  youtubeEmbedUrl?: string;
  startedAt: string;
  ended?: boolean;
}

interface StreamChatMsg {
  id: string;
  streamId: string;
  userId: string;
  callsign: string;
  displayName: string;
  body: string;
  createdAt: string;
}

interface Props {
  currentUser: UserProfile | null;
  onRequireAuth: () => void;
}

const STREAMS_TOPIC = 'caisterplayz_streams_live_v1';
const HOSTED_STREAM_KEY = 'cp_hosted_stream_v1';
const ICE_SERVERS = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];

function loadHostedStream(): LiveStreamRoom | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(HOSTED_STREAM_KEY);
    return raw ? (JSON.parse(raw) as LiveStreamRoom) : null;
  } catch {
    return null;
  }
}

function saveHostedStream(room: LiveStreamRoom | null): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    if (room) window.localStorage.setItem(HOSTED_STREAM_KEY, JSON.stringify(room));
    else window.localStorage.removeItem(HOSTED_STREAM_KEY);
  } catch {
    // ignore
  }
}

function waitForIceComplete(pc: RTCPeerConnection, timeoutMs = 1500): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, timeoutMs);
    const onState = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

function extractYouTubeEmbed(input: string): string | undefined {
  const s = input.trim();
  if (!s) return undefined;
  const watchMatch = s.match(/[?&]v=([a-zA-Z0-9_-]{11})/);
  if (watchMatch) return `https://www.youtube.com/embed/${watchMatch[1]}?autoplay=1`;
  const shortMatch = s.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/);
  if (shortMatch) return `https://www.youtube.com/embed/${shortMatch[1]}?autoplay=1`;
  const liveMatch = s.match(/youtube\.com\/live\/([a-zA-Z0-9_-]{11})/);
  if (liveMatch) return `https://www.youtube.com/embed/${liveMatch[1]}?autoplay=1`;
  return undefined;
}

function getViewerSessionId(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    let id = window.sessionStorage.getItem('cp_viewer_id');
    if (!id) {
      id = 'v_' + Math.random().toString(36).slice(2, 10);
      window.sessionStorage.setItem('cp_viewer_id', id);
    }
    return id;
  }
  return 'v_native_' + Math.random().toString(36).slice(2, 8);
}

export function LiveStreamScreen({ currentUser, onRequireAuth }: Props) {
  const [streams, setStreams] = useState<LiveStreamRoom[]>(() => {
    const hosted = loadHostedStream();
    return hosted ? [hosted] : [];
  });
  const [activeStream, setActiveStream] = useState<LiveStreamRoom | null>(() => loadHostedStream());
  const [showGoLive, setShowGoLive] = useState(false);

  // Go Live form
  const [streamTitle, setStreamTitle] = useState('');
  const [streamGame, setStreamGame] = useState<'Fortnite' | 'Roblox'>('Fortnite');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [rtcStatus, setRtcStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hostPeersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const viewerPeerRef = useRef<RTCPeerConnection | null>(null);

  // Active room real viewers & real chat
  const [viewerCount, setViewerCount] = useState(0);
  const [chatMessages, setChatMessages] = useState<StreamChatMsg[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatError, setChatError] = useState<string | null>(null);
  const viewerIdRef = useRef(getViewerSessionId());

  const fetchStreams = useCallback(async () => {
    try {
      const res = await fetch(
        `https://ntfy.sh/${STREAMS_TOPIC}/json?poll=1&since=all`
      );
      if (!res.ok) return;
      const text = await res.text();
      if (!text.trim()) return;
      const map = new Map<string, LiveStreamRoom>();
      for (const line of text.trim().split('\n')) {
        try {
          const env = JSON.parse(line);
          if (env.event !== 'message' || !env.message) continue;
          const payload = JSON.parse(env.message);
          if (payload.type === 'start_stream' && payload.stream?.id) {
            map.set(payload.stream.id, payload.stream);
          } else if (payload.type === 'end_stream' && payload.id) {
            map.delete(payload.id);
          }
        } catch {
          // ignore malformed line
        }
      }
      const hosted = loadHostedStream();
      if (hosted && !map.has(hosted.id)) {
        map.set(hosted.id, hosted);
      }
      const list = Array.from(map.values()).sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
      );
      setStreams(list);
    } catch {
      // ignore offline
    }
  }, []);

  useEffect(() => {
    fetchStreams();
    const id = setInterval(fetchStreams, 8000);
    return () => clearInterval(id);
  }, [fetchStreams]);

  // Attach local or remote MediaStream to HTML video element on web
  useEffect(() => {
    if (Platform.OS === 'web' && videoRef.current) {
      videoRef.current.srcObject = localStream || remoteStream || null;
    }
  }, [localStream, remoteStream, activeStream]);

  // Real peer-to-peer WebRTC live video & audio signaling
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof RTCPeerConnection === 'undefined') return;
    if (!activeStream || activeStream.youtubeEmbedUrl) return;

    const isHost = currentUser?.id === activeStream.hostId;
    const rtcTopic = `caisterplayz_rtc_${activeStream.id}`;
    const myId = currentUser?.id || viewerIdRef.current;
    const handledMsgs = new Set<string>();
    let cancelled = false;

    if (isHost && localStream) {
      setRtcStatus('connected');
      const pollHost = async () => {
        try {
          const res = await fetch(`https://ntfy.sh/${rtcTopic}/json?poll=1&since=all`);
          if (!res.ok || cancelled) return;
          const text = await res.text();
          if (!text.trim()) return;
          for (const line of text.trim().split('\n')) {
            try {
              const env = JSON.parse(line);
              if (env.event !== 'message' || !env.message || handledMsgs.has(env.id)) continue;
              handledMsgs.add(env.id);
              const sig = JSON.parse(env.message);

              if (sig.type === 'rtc_join' && sig.viewerId && !hostPeersRef.current.has(sig.viewerId)) {
                const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
                hostPeersRef.current.set(sig.viewerId, pc);
                localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
                const offer = await pc.createOffer();
                await pc.setLocalDescription(offer);
                await waitForIceComplete(pc);
                if (pc.localDescription?.sdp) {
                  fetch(`https://ntfy.sh/${rtcTopic}`, {
                    method: 'POST',
                    body: JSON.stringify({
                      type: 'rtc_offer',
                      viewerId: sig.viewerId,
                      sdp: pc.localDescription.sdp,
                    }),
                  }).catch(() => {});
                }
              } else if (sig.type === 'rtc_answer' && sig.viewerId && sig.sdp) {
                const pc = hostPeersRef.current.get(sig.viewerId);
                if (pc && pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription({ type: 'answer', sdp: sig.sdp });
                }
              }
            } catch {
              // ignore malformed signal
            }
          }
        } catch {
          // ignore
        }
      };

      pollHost();
      const timer = setInterval(pollHost, 2000);
      return () => {
        cancelled = true;
        clearInterval(timer);
        hostPeersRef.current.forEach((pc) => pc.close());
        hostPeersRef.current.clear();
      };
    }

    if (!isHost) {
      setRtcStatus('connecting');
      setRemoteStream(null);
      fetch(`https://ntfy.sh/${rtcTopic}`, {
        method: 'POST',
        body: JSON.stringify({ type: 'rtc_join', viewerId: myId }),
      }).catch(() => {});

      const pollViewer = async () => {
        try {
          const res = await fetch(`https://ntfy.sh/${rtcTopic}/json?poll=1&since=all`);
          if (!res.ok || cancelled) return;
          const text = await res.text();
          if (!text.trim()) return;
          for (const line of text.trim().split('\n')) {
            try {
              const env = JSON.parse(line);
              if (env.event !== 'message' || !env.message || handledMsgs.has(env.id)) continue;
              handledMsgs.add(env.id);
              const sig = JSON.parse(env.message);

              if (sig.type === 'rtc_offer' && sig.viewerId === myId && sig.sdp && !viewerPeerRef.current) {
                const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
                viewerPeerRef.current = pc;
                pc.ontrack = (ev) => {
                  const stream = ev.streams?.[0] || new MediaStream([ev.track]);
                  setRemoteStream(stream);
                  setRtcStatus('connected');
                };
                await pc.setRemoteDescription({ type: 'offer', sdp: sig.sdp });
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await waitForIceComplete(pc);
                if (pc.localDescription?.sdp) {
                  fetch(`https://ntfy.sh/${rtcTopic}`, {
                    method: 'POST',
                    body: JSON.stringify({
                      type: 'rtc_answer',
                      viewerId: myId,
                      sdp: pc.localDescription.sdp,
                    }),
                  }).catch(() => {});
                }
              }
            } catch {
              // ignore
            }
          }
        } catch {
          // ignore
        }
      };

      pollViewer();
      const timer = setInterval(pollViewer, 2000);
      return () => {
        cancelled = true;
        clearInterval(timer);
        if (viewerPeerRef.current) {
          viewerPeerRef.current.close();
          viewerPeerRef.current = null;
        }
        setRemoteStream(null);
        setRtcStatus('idle');
      };
    }
  }, [activeStream, currentUser, localStream]);

  // Real viewer heartbeat + real live chat polling for active stream
  useEffect(() => {
    if (!activeStream) {
      setChatMessages([]);
      setViewerCount(0);
      return;
    }
    const roomTopic = `caisterplayz_room_${activeStream.id}`;

    const sendHeartbeat = () => {
      fetch(`https://ntfy.sh/${roomTopic}`, {
        method: 'POST',
        body: JSON.stringify({
          type: 'viewer_ping',
          viewerId: currentUser?.id || viewerIdRef.current,
          ts: Date.now(),
        }),
      }).catch(() => {});
    };

    const pollRoom = async () => {
      try {
        const res = await fetch(
          `https://ntfy.sh/${roomTopic}/json?poll=1&since=all`
        );
        if (!res.ok) return;
        const text = await res.text();
        if (!text.trim()) return;
        const now = Date.now();
        const activeViewers = new Set<string>();
        const msgs: StreamChatMsg[] = [];
        for (const line of text.trim().split('\n')) {
          try {
            const env = JSON.parse(line);
            if (env.event !== 'message' || !env.message) continue;
            const payload = JSON.parse(env.message);
            if (payload.type === 'viewer_ping' && payload.viewerId) {
              if (now - Number(payload.ts || 0) < 45_000) {
                activeViewers.add(String(payload.viewerId));
              }
            } else if (payload.type === 'chat' && payload.msg?.id) {
              msgs.push(payload.msg);
            }
          } catch {
            // ignore
          }
        }
        setViewerCount(Math.max(1, activeViewers.size));
        setChatMessages(msgs);
      } catch {
        // ignore
      }
    };

    sendHeartbeat();
    pollRoom();
    const pingTimer = setInterval(sendHeartbeat, 20_000);
    const pollTimer = setInterval(pollRoom, 2_500);
    return () => {
      clearInterval(pingTimer);
      clearInterval(pollTimer);
    };
  }, [activeStream, currentUser]);

  const handleStartStream = async (source: 'screen' | 'camera' | 'youtube') => {
    if (!currentUser) return onRequireAuth();
    const cleanedTitle = streamTitle.trim();
    if (cleanedTitle.length < 3) {
      setFormError('Enter a stream title (at least 3 characters).');
      return;
    }
    if (containsProfanity(cleanedTitle)) {
      setFormError('Swearing is not allowed in stream titles.');
      return;
    }
    setFormError(null);

    let embedUrl: string | undefined;
    if (source === 'youtube') {
      embedUrl = extractYouTubeEmbed(youtubeUrl);
      if (!embedUrl) {
        setFormError('Paste a valid YouTube Live or video link.');
        return;
      }
    } else if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.mediaDevices) {
      try {
        const media =
          source === 'screen'
            ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
            : await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        setLocalStream(media);
      } catch {
        setFormError('Permission denied for screen/camera capture.');
        return;
      }
    }

    const room: LiveStreamRoom = {
      id: 'st_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      hostId: currentUser.id,
      hostCallsign: currentUser.callsign,
      hostDisplayName: currentUser.displayName,
      title: cleanedTitle,
      game: streamGame,
      youtubeEmbedUrl: embedUrl,
      startedAt: new Date().toISOString(),
    };

    fetch(`https://ntfy.sh/${STREAMS_TOPIC}`, {
      method: 'POST',
      body: JSON.stringify({ type: 'start_stream', stream: room }),
    }).catch(() => {});

    saveHostedStream(room);
    setStreams((prev) => [room, ...prev.filter((s) => s.id !== room.id)]);
    setActiveStream(room);
    setShowGoLive(false);
    setStreamTitle('');
    setYoutubeUrl('');
  };

  const handleEndStream = () => {
    if (!activeStream) return;
    saveHostedStream(null);
    if (localStream) {
      localStream.getTracks().forEach((t) => t.stop());
      setLocalStream(null);
    }
    fetch(`https://ntfy.sh/${STREAMS_TOPIC}`, {
      method: 'POST',
      body: JSON.stringify({ type: 'end_stream', id: activeStream.id }),
    }).catch(() => {});
    setStreams((prev) => prev.filter((s) => s.id !== activeStream.id));
    setActiveStream(null);
  };

  const handleSendChat = () => {
    if (!currentUser) return onRequireAuth();
    if (!activeStream) return;
    const text = chatInput.trim();
    if (!text) return;
    if (containsProfanity(text)) {
      setChatError('Swearing is not allowed in live chat.');
      return;
    }
    setChatError(null);
    const msg: StreamChatMsg = {
      id: 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      streamId: activeStream.id,
      userId: currentUser.id,
      callsign: currentUser.callsign,
      displayName: currentUser.displayName,
      body: text,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, msg]);
    setChatInput('');
    fetch(`https://ntfy.sh/caisterplayz_room_${activeStream.id}`, {
      method: 'POST',
      body: JSON.stringify({ type: 'chat', msg }),
    }).catch(() => {});
  };

  // ACTIVE STREAM VIEW (Video + Real Viewer Count + Real Live Chat)
  if (activeStream) {
    const isHost = currentUser?.id === activeStream.hostId;
    return (
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        <View style={styles.roomTopBar}>
          <Pressable
            onPress={() => {
              if (!isHost) setActiveStream(null);
            }}
            style={styles.backBtn}
          >
            <Ionicons name="arrow-back" size={16} color="#38BDF8" />
            <Text style={styles.backBtnText}>ALL STREAMS</Text>
          </Pressable>
          <View style={styles.liveStatsRow}>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>LIVE</Text>
            </View>
            <View style={styles.viewerPill}>
              <Ionicons name="eye" size={14} color="#38BDF8" />
              <Text style={styles.viewerText}>
                {formatCompactNumber(viewerCount)} watching
              </Text>
            </View>
            {isHost && (
              <Pressable onPress={handleEndStream} style={styles.endBtn}>
                <Text style={styles.endBtnText}>END STREAM</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Real Video Stage */}
        <View style={styles.stageBox}>
          {activeStream.youtubeEmbedUrl && Platform.OS === 'web' ? (
            <iframe
              src={activeStream.youtubeEmbedUrl}
              style={{ width: '100%', height: '100%', border: 'none' }}
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : (localStream || remoteStream) && Platform.OS === 'web' ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted={isHost}
              controls={!isHost}
              style={{ width: '100%', height: '100%', objectFit: 'contain', backgroundColor: '#000' }}
            />
          ) : (
            <View style={styles.stagePlaceholder}>
              <Ionicons name="radio" size={40} color="#FF7A00" />
              <Text style={styles.stagePlaceholderTitle}>
                {rtcStatus === 'connecting'
                  ? `Connecting live video from ${activeStream.hostDisplayName}...`
                  : `${activeStream.hostDisplayName} is LIVE playing ${activeStream.game}`}
              </Text>
              <Text style={styles.stagePlaceholderSub}>
                Live chat and real viewer count are synced below.
              </Text>
            </View>
          )}
        </View>

        {/* Stream Info */}
        <View style={styles.infoCard}>
          <Text style={styles.streamTitle}>{activeStream.title}</Text>
          <Text style={styles.streamMeta}>
            {activeStream.hostDisplayName} (@{activeStream.hostCallsign}) · {activeStream.game}
          </Text>
        </View>

        {/* Real Live Chat */}
        <View style={styles.chatCard}>
          <Text style={styles.chatHeader}>
            LIVE CHAT ({formatCompactNumber(chatMessages.length)})
          </Text>
          <View style={styles.chatList}>
            {chatMessages.length === 0 ? (
              <Text style={styles.chatEmpty}>No messages yet. Say hi in live chat!</Text>
            ) : (
              chatMessages.map((m) => (
                <View key={m.id} style={styles.chatRow}>
                  <Text style={styles.chatAuthor}>@{m.callsign}: </Text>
                  <Text style={styles.chatBody}>{m.body}</Text>
                </View>
              ))
            )}
          </View>
          {chatError && <Text style={styles.errText}>{chatError}</Text>}
          <View style={styles.chatInputRow}>
            <TextInput
              style={styles.chatInput}
              value={chatInput}
              onChangeText={(t) => {
                setChatInput(t);
                setChatError(null);
              }}
              placeholder={currentUser ? 'Send a live message...' : 'Sign in to chat...'}
              placeholderTextColor={COLORS.textDim}
              onSubmitEditing={handleSendChat}
            />
            <Pressable onPress={handleSendChat} style={styles.sendBtn}>
              <Ionicons name="send" size={16} color="#05070A" />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    );
  }

  // LIVE STREAMS DIRECTORY + GO LIVE PANEL
  const anyLive = streams.length > 0;
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <View style={styles.heroRow}>
        {/* STREAM TRACKER (Read-only — matches Live Tracker style) */}
        <View pointerEvents="none" style={styles.streamTrackerBubble}>
          <Text style={styles.streamTrackerTitle}>Stream{'\n'}Tracker</Text>
          <View style={styles.trackerDotsRow}>
            <View
              style={[
                styles.trackerDot,
                styles.trackerGreenDot,
                !anyLive && styles.trackerDotDim,
              ]}
            />
            <View
              style={[
                styles.trackerDot,
                styles.trackerRedDot,
                anyLive && styles.trackerDotDim,
              ]}
            />
          </View>
          <Text style={styles.streamTrackerStatus}>
            {anyLive ? `${formatCompactNumber(streams.length)} LIVE NOW` : 'Offline'}
          </Text>
        </View>

        <View style={{ flex: 1, alignItems: 'flex-end', gap: 8 }}>
          <Text style={styles.pageEyebrow}>REAL VIEWERS · REAL LIVE CHAT</Text>
          <Text style={styles.pageTitle}>CaisterPlayz Live</Text>
          <Pressable
            onPress={() => {
              if (!currentUser) return onRequireAuth();
              setShowGoLive((v) => !v);
            }}
            style={styles.goLiveBtn}
          >
            <Ionicons name="radio" size={16} color="#05070A" />
            <Text style={styles.goLiveBtnText}>{showGoLive ? 'CANCEL' : 'GO LIVE'}</Text>
          </Pressable>
        </View>
      </View>

      {showGoLive && (
        <View style={styles.goLiveCard}>
          <Text style={styles.cardHeading}>START YOUR LIVE STREAM</Text>
          <TextInput
            style={styles.input}
            value={streamTitle}
            onChangeText={(t) => {
              setStreamTitle(t);
              setFormError(null);
            }}
            placeholder="Stream title (e.g. Fortnite Ranked Grinding)..."
            placeholderTextColor={COLORS.textDim}
          />
          <View style={styles.gameRow}>
            {(['Fortnite', 'Roblox'] as const).map((g) => (
              <Pressable
                key={g}
                onPress={() => setStreamGame(g)}
                style={[styles.gamePill, streamGame === g && styles.gamePillActive]}
              >
                <Text style={[styles.gamePillText, streamGame === g && { color: '#05070A' }]}>
                  {g}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.input}
            value={youtubeUrl}
            onChangeText={setYoutubeUrl}
            placeholder="Optional: YouTube Live link (so viewers watch your HD stream)"
            placeholderTextColor={COLORS.textDim}
            autoCapitalize="none"
          />
          {formError && <Text style={styles.errText}>{formError}</Text>}
          <View style={styles.startBtnsRow}>
            <Pressable
              onPress={() => handleStartStream('screen')}
              style={styles.startActionBtn}
            >
              <Ionicons name="desktop-outline" size={16} color="#05070A" />
              <Text style={styles.startActionText}>SHARE SCREEN</Text>
            </Pressable>
            <Pressable
              onPress={() => handleStartStream('camera')}
              style={[styles.startActionBtn, { backgroundColor: '#38BDF8' }]}
            >
              <Ionicons name="videocam-outline" size={16} color="#05070A" />
              <Text style={styles.startActionText}>CAMERA</Text>
            </Pressable>
            <Pressable
              onPress={() => handleStartStream('youtube')}
              style={[styles.startActionBtn, { backgroundColor: '#EF4444' }]}
            >
              <Ionicons name="logo-youtube" size={16} color="#FFFFFF" />
              <Text style={[styles.startActionText, { color: '#FFFFFF' }]}>YOUTUBE LIVE</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* LIVE NOW LIST */}
      <Text style={styles.sectionHeading}>
        LIVE NOW ({formatCompactNumber(streams.length)})
      </Text>
      {streams.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="radio-outline" size={32} color="#38BDF8" />
          <Text style={styles.emptyTitle}>Nobody is live right now</Text>
          <Text style={styles.emptySub}>
            Hit GO LIVE above to start streaming Fortnite or Roblox with real viewers and real live chat.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          {streams.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => setActiveStream(s)}
              style={styles.streamCard}
            >
              <View style={styles.liveBadge}>
                <View style={styles.liveDot} />
                <Text style={styles.liveBadgeText}>LIVE</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.streamCardTitle}>{s.title}</Text>
                <Text style={styles.streamCardMeta}>
                  {s.hostDisplayName} (@{s.hostCallsign}) · {s.game}
                </Text>
              </View>
              <View style={styles.watchPill}>
                <Text style={styles.watchPillText}>WATCH</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgDeep },
  content: { padding: 18, gap: 16, maxWidth: 920, width: '100%', alignSelf: 'center' },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  streamTrackerBubble: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: '#38BDF8',
    backgroundColor: '#0A1018',
    alignItems: 'center',
    minWidth: 132,
    gap: 6,
  },
  streamTrackerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 19,
  },
  trackerDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginVertical: 2,
  },
  trackerDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  trackerGreenDot: {
    backgroundColor: '#22C55E',
  },
  trackerRedDot: {
    backgroundColor: '#EF4444',
  },
  trackerDotDim: {
    opacity: 0.22,
  },
  streamTrackerStatus: {
    color: '#FF7A00',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  pageEyebrow: { color: '#38BDF8', fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  pageTitle: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginTop: 2 },
  goLiveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF7A00',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  goLiveBtnText: { color: '#05070A', fontSize: 12, fontWeight: '900', letterSpacing: 0.8 },
  goLiveCard: {
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#0D131E',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    gap: 12,
  },
  cardHeading: { color: '#38BDF8', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  input: {
    backgroundColor: '#05070A',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
  },
  gameRow: { flexDirection: 'row', gap: 10 },
  gamePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#38BDF8',
    backgroundColor: '#05070A',
  },
  gamePillActive: { backgroundColor: '#FF7A00', borderColor: '#FF7A00' },
  gamePillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  startBtnsRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  startActionBtn: {
    flex: 1,
    minWidth: 120,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF7A00',
    paddingVertical: 11,
    borderRadius: 10,
  },
  startActionText: { color: '#05070A', fontSize: 11, fontWeight: '900' },
  sectionHeading: { color: '#94A3B8', fontSize: 11, fontWeight: '900', letterSpacing: 1.1 },
  emptyCard: {
    padding: 28,
    borderRadius: 16,
    backgroundColor: '#0D131E',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.25)',
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  emptySub: { color: '#94A3B8', fontSize: 13, textAlign: 'center', maxWidth: 420 },
  streamCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#0D131E',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  streamCardTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '900' },
  streamCardMeta: { color: '#94A3B8', fontSize: 12, marginTop: 2 },
  watchPill: { backgroundColor: '#FF7A00', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
  watchPillText: { color: '#05070A', fontSize: 11, fontWeight: '900' },
  roomTopBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  backBtnText: { color: '#38BDF8', fontSize: 12, fontWeight: '900' },
  liveStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EF4444',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#FFFFFF' },
  liveBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  viewerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0D131E',
    borderWidth: 1,
    borderColor: '#38BDF8',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  viewerText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  endBtn: { backgroundColor: '#EF4444', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  endBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900' },
  stageBox: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  stagePlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 20 },
  stagePlaceholderTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900', textAlign: 'center' },
  stagePlaceholderSub: { color: '#94A3B8', fontSize: 13, textAlign: 'center' },
  infoCard: { padding: 14, borderRadius: 14, backgroundColor: '#0D131E', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
  streamTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  streamMeta: { color: '#94A3B8', fontSize: 12, marginTop: 4 },
  chatCard: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#0D131E',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    gap: 10,
  },
  chatHeader: { color: '#38BDF8', fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  chatList: { minHeight: 120, maxHeight: 260, gap: 6 },
  chatEmpty: { color: '#64748B', fontSize: 13, fontStyle: 'italic' },
  chatRow: { flexDirection: 'row', flexWrap: 'wrap' },
  chatAuthor: { color: '#FF7A00', fontSize: 13, fontWeight: '900' },
  chatBody: { color: '#FFFFFF', fontSize: 13 },
  chatInputRow: { flexDirection: 'row', gap: 8 },
  chatInput: {
    flex: 1,
    backgroundColor: '#05070A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: '#FFFFFF',
    fontSize: 13,
  },
  sendBtn: {
    width: 42,
    borderRadius: 10,
    backgroundColor: '#FF7A00',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errText: { color: '#EF4444', fontSize: 12, fontWeight: '700' },
});
