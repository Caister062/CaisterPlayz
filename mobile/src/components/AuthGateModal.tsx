import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import { UserProfile } from '../types';
import { COLORS } from '../theme/tokens';

interface Props {
  visible: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthGateModal({ visible, onClose, onAuthenticated }: Props) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [callsign, setCallsign] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [epicName, setEpicName] = useState('');
  const [robloxUsername, setRobloxUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') {
      AppleAuthentication.isAvailableAsync()
        .then(setAppleAvailable)
        .catch(() => setAppleAvailable(false));
    }
  }, []);

  const handleAppleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });
      if (!credential.identityToken) {
        throw new Error('Apple did not return an identity token.');
      }
      const res = await api.appleSignIn({
        identityToken: credential.identityToken,
        fullName: credential.fullName,
      });
      onAuthenticated(res.user);
      onClose();
    } catch (err: unknown) {
      const e = err as { code?: string; message?: string };
      if (e.code !== 'ERR_REQUEST_CANCELED') {
        setError(e.message || 'Sign in with Apple failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await api.register({
          callsign,
          displayName,
          email,
          password,
          epicName: epicName.trim() || undefined,
          robloxUsername: robloxUsername.trim() || undefined,
        });
        onAuthenticated(res.user);
      } else {
        const res = await api.login(identifier, password);
        onAuthenticated(res.user);
      }
      onClose();
    } catch (err: unknown) {
      const e = err as { message?: string };
      setError(e.message || 'Authentication error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>CAISTERPLAYZ</Text>
              <Text style={styles.title}>
                {mode === 'register' ? 'Create Account' : 'Sign In'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.textMuted} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {appleAvailable && (
              <View style={styles.appleWrap}>
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
                  cornerRadius={12}
                  style={styles.appleBtn}
                  onPress={handleAppleSignIn}
                />
                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>OR USE EMAIL</Text>
                  <View style={styles.dividerLine} />
                </View>
              </View>
            )}

            <View style={styles.tabs}>
              <Pressable
                onPress={() => {
                  setMode('register');
                  setError(null);
                }}
                style={[styles.tab, mode === 'register' && styles.tabActive]}
              >
                <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>
                  SIGN UP
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMode('login');
                  setError(null);
                }}
                style={[styles.tab, mode === 'login' && styles.tabActive]}
              >
                <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>
                  SIGN IN
                </Text>
              </Pressable>
            </View>

            {mode === 'register' ? (
              <>
                <Text style={styles.label}>Username (e.g. caister_fn)</Text>
                <TextInput
                  style={styles.input}
                  value={callsign}
                  onChangeText={setCallsign}
                  placeholder="caisterplayz"
                  placeholderTextColor={COLORS.textDim}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.label}>Display Name</Text>
                <TextInput
                  style={styles.input}
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Caister"
                  placeholderTextColor={COLORS.textDim}
                />

                <Text style={styles.label}>Email</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.textDim}
                  autoCapitalize="none"
                  keyboardType="email-address"
                />

                <Text style={styles.label}>Password (min 6 chars)</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.textDim}
                  secureTextEntry
                />

                <View style={styles.optionalBox}>
                  <Text style={styles.optionalTitle}>LINK REAL GAME PROFILES (OPTIONAL)</Text>
                  <Text style={styles.label}>Epic Games / Fortnite Display Name</Text>
                  <TextInput
                    style={styles.input}
                    value={epicName}
                    onChangeText={setEpicName}
                    placeholder="Your real Epic display name"
                    placeholderTextColor={COLORS.textDim}
                  />
                  <Text style={styles.label}>
                    Real Roblox Username (verified live via Roblox API!)
                  </Text>
                  <TextInput
                    style={styles.input}
                    value={robloxUsername}
                    onChangeText={setRobloxUsername}
                    placeholder="Exact Roblox username"
                    placeholderTextColor={COLORS.textDim}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                </View>
              </>
            ) : (
              <>
                <Text style={styles.label}>Username or Email</Text>
                <TextInput
                  style={styles.input}
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="caisterplayz or you@example.com"
                  placeholderTextColor={COLORS.textDim}
                  autoCapitalize="none"
                />
                <Text style={styles.label}>Password</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.textDim}
                  secureTextEntry
                />
              </>
            )}

            {error && <Text style={styles.errorText}>{error}</Text>}

            <Pressable
              onPress={handleSubmit}
              disabled={busy}
              style={[styles.submitBtn, busy && { opacity: 0.6 }]}
            >
              {busy ? (
                <ActivityIndicator color="#060A11" />
              ) : (
                <Text style={styles.submitText}>
                  {mode === 'register' ? 'CREATE ACCOUNT' : 'SIGN IN'}
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.82)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    maxHeight: '90%',
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  eyebrow: {
    color: COLORS.fortnite,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.4,
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: '900',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 20,
    gap: 10,
  },
  appleWrap: {
    marginBottom: 8,
  },
  appleBtn: {
    width: '100%',
    height: 48,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    color: COLORS.textDim,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: COLORS.bg,
    borderRadius: 12,
    padding: 4,
    marginBottom: 6,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: COLORS.surfaceHighlight,
  },
  tabText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  tabTextActive: {
    color: COLORS.fortnite,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
  },
  optionalBox: {
    marginTop: 8,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 229, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.18)',
    gap: 8,
  },
  optionalTitle: {
    color: COLORS.fortnite,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  submitBtn: {
    marginTop: 10,
    backgroundColor: COLORS.fortnite,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  submitText: {
    color: '#060A11',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
