/**
 * Secure Token Storage Service
 *
 * - Native (iOS/Android): SecureStore (Keychain / Keystore)
 * - Web: in-memory only (no plaintext localStorage/AsyncStorage persistence)
 */
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SECURE_KEYS = {
  ACCESS_TOKEN: 'secure_access_token',
  REFRESH_TOKEN: 'secure_refresh_token',
} as const;

const isWeb = Platform.OS === 'web';

// ─── In-memory tokens (fast, no I/O) ──────────────────────────────────
let inMemoryAccessToken: string | null = null;
let inMemoryRefreshToken: string | null = null;

// ─── Access Token ─────────────────────────────────────────────────────

/** Get access token from memory (instant, no async) */
export const getAccessToken = (): string | null => inMemoryAccessToken;

/** Set access token in memory + persist securely */
export const setAccessToken = async (token: string): Promise<void> => {
  inMemoryAccessToken = token;
  if (isWeb) return;
  try {
    await SecureStore.setItemAsync(SECURE_KEYS.ACCESS_TOKEN, token);
  } catch (error) {
    console.error('[TokenStorage] Failed to persist access token:', error);
  }
};

/** Restore access token into memory (call on app start) */
export const restoreAccessToken = async (): Promise<string | null> => {
  if (isWeb) return inMemoryAccessToken;
  try {
    const token = await SecureStore.getItemAsync(SECURE_KEYS.ACCESS_TOKEN);
    if (token) {
      inMemoryAccessToken = token;
    }
    return token;
  } catch (error) {
    console.error('[TokenStorage] Failed to restore access token:', error);
    return null;
  }
};

// ─── Refresh Token ────────────────────────────────────────────────────

/** Get refresh token */
export const getRefreshToken = async (): Promise<string | null> => {
  if (isWeb) return inMemoryRefreshToken;
  try {
    return await SecureStore.getItemAsync(SECURE_KEYS.REFRESH_TOKEN);
  } catch (error) {
    console.error('[TokenStorage] Failed to get refresh token:', error);
    return null;
  }
};

/** Save refresh token securely */
export const setRefreshToken = async (token: string): Promise<void> => {
  inMemoryRefreshToken = token;
  if (isWeb) return;
  try {
    await SecureStore.setItemAsync(SECURE_KEYS.REFRESH_TOKEN, token);
  } catch (error) {
    console.error('[TokenStorage] Failed to save refresh token:', error);
  }
};

// ─── Bulk Operations ──────────────────────────────────────────────────

/** Save both tokens after login or refresh */
export const saveTokens = async (
  accessToken: string,
  refreshToken: string
): Promise<void> => {
  inMemoryAccessToken = accessToken;
  inMemoryRefreshToken = refreshToken;
  if (isWeb) return;
  try {
    await Promise.all([
      SecureStore.setItemAsync(SECURE_KEYS.ACCESS_TOKEN, accessToken),
      SecureStore.setItemAsync(SECURE_KEYS.REFRESH_TOKEN, refreshToken),
    ]);
    console.log('[TokenStorage] Tokens saved successfully');
  } catch (error) {
    console.warn('[TokenStorage] Error saving tokens:', error);
  }
};

/** Clear all tokens (logout) */
export const clearTokens = async (): Promise<void> => {
  inMemoryAccessToken = null;
  inMemoryRefreshToken = null;
  if (isWeb) return;
  try {
    await Promise.all([
      SecureStore.deleteItemAsync(SECURE_KEYS.ACCESS_TOKEN),
      SecureStore.deleteItemAsync(SECURE_KEYS.REFRESH_TOKEN),
    ]);
    console.log('[TokenStorage] Tokens cleared');
  } catch (error) {
    console.error('[TokenStorage] Failed to clear tokens:', error);
  }
};
