import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { File } from 'expo-file-system';

/*
 * API base URL.
 * EXPO_PUBLIC_API_URL may be given with or without the trailing "/api"
 * (e.g. https://my-backend.onrender.com or https://my-backend.onrender.com/api).
 * Both work, because every backend route lives under /api.
 */
const RAW_URL = (process.env.EXPO_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');

export const SITE_URL = RAW_URL.replace(/\/api\/?$/i, '');
export const BASE_URL = /\/api$/i.test(RAW_URL) ? RAW_URL : `${RAW_URL}/api`;

// Render free servers can take ~30-50 s to wake up, so allow a generous timeout
const REQUEST_TIMEOUT_MS = 45000;

/* ------------------------------------------------------------------ */
/* Login token: kept in the phone's secure storage (Keychain/Keystore) */
/* ------------------------------------------------------------------ */

// "authToken" = short-lived ACCESS token (name kept so older installs keep working)
// "refreshToken" = long-lived (30 days, sliding) token used only to get a new access token
const TOKEN_KEY = 'authToken';
const REFRESH_KEY = 'refreshToken';
const LAST_LOGIN_KEY = 'lastLogin';

export async function saveToken(token) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  // remove the old, less secure copy if it exists
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
}

// Save everything the server returns after login / refresh / password reset
export async function saveSession(response) {
  const access = response?.accessToken || response?.token;
  if (access) await saveToken(access);
  if (response?.refreshToken) {
    await SecureStore.setItemAsync(REFRESH_KEY, response.refreshToken);
  }
}

export async function getToken() {
  const secure = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
  if (secure) return secure;

  // One-time migration for people who logged in with an older app version
  const legacy = await AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
  if (legacy) {
    await saveToken(legacy).catch(() => {});
    return legacy;
  }
  return null;
}

export async function getRefreshToken() {
  return SecureStore.getItemAsync(REFRESH_KEY).catch(() => null);
}

// Removes BOTH tokens from this phone (does not tell the server; use logout() for that)
export async function clearToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  await SecureStore.deleteItemAsync(REFRESH_KEY).catch(() => {});
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
}

// Remember the last number and whether it has a password (only to pick the right login tab)
export async function rememberLogin(phone, hasPassword) {
  await AsyncStorage.setItem(LAST_LOGIN_KEY, JSON.stringify({ phone, hasPassword: !!hasPassword })).catch(() => {});
}

export async function getLastLogin() {
  try {
    return JSON.parse((await AsyncStorage.getItem(LAST_LOGIN_KEY)) || 'null');
  } catch {
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Silent token renewal                                                 */
/* ------------------------------------------------------------------ */

let sessionEndedHandler = null;
// AppNavigator registers a function here that sends the user to the login screen
export function setSessionEndedHandler(fn) {
  sessionEndedHandler = fn;
}

async function timedFetch(path, init) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(`${BASE_URL}${path}`, { ...init, signal: controller.signal, cache: 'no-store' });
  } finally {
    clearTimeout(timer);
  }
}

let refreshing = null; // only ONE refresh runs at a time, others wait for it

/*
 * Returns 'ok' (new tokens saved), 'ended' (server says the login is over)
 * or 'offline' (could not reach the server; keep the login and try later).
 */
function refreshSession() {
  if (refreshing) return refreshing;

  refreshing = (async () => {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) return 'ended';

    try {
      const res = await timedFetch('/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (res.ok) {
        await saveSession(await res.json());
        return 'ok';
      }
      // 400/401/403 = refresh token rejected -> really logged out. 429/5xx = try again later
      if (res.status === 400 || res.status === 401 || res.status === 403) return 'ended';
      return 'offline';
    } catch {
      return 'offline';
    }
  })().finally(() => {
    refreshing = null;
  });

  return refreshing;
}

async function endSession() {
  await clearToken();
  sessionEndedHandler?.();
}

/* ------------------------------------------------------------------ */
/* HTTP helper                                                          */
/* ------------------------------------------------------------------ */

export async function api(path, options = {}, _retried = false) {
  const token = await getToken();

  const headers = {
    ...(options.headers || {}),
  };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response;

  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers: {
        ...headers,
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (err) {
    const error = new Error(
      err?.name === 'AbortError'
        ? 'The server is taking too long to respond. Please try again.'
        : 'Unable to connect. Please check your internet connection and try again.'
    );
    error.isNetworkError = true;
    throw error;
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();

  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  // Access token expired / session replaced: renew it silently and repeat the request once
  if (
    response.status === 401 &&
    token &&
    !_retried &&
    !options.noRefresh &&
    !path.startsWith('/auth/')
  ) {
    // another request may already have renewed the token while this one was in flight
    const stored = await getToken();
    if (stored && stored !== token) {
      return api(path, options, true);
    }

    const result = await refreshSession();

    if (result === 'ok') {
      return api(path, options, true);
    }

    if (result === 'offline') {
      const error = new Error('Unable to connect. Please check your internet connection and try again.');
      error.isNetworkError = true;
      throw error;
    }

    // 'ended': the 30-day login is over, or the user logged out / blocked elsewhere
    await endSession();
  }

  if (!response.ok) {
    const error = new Error(
      data.message || 'Something went wrong'
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}

export const authApi = {
  // via is optional: the server decides (WhatsApp first, SMS as automatic fallback)
  sendOtp: (phone, via) =>
    api('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, via }),
    }),

  resendOtp: (phone, via) =>
    api('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, via }),
    }),

  verifyOtp: (phone, otp) =>
    api('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, otp }),
    }),

  loginPassword: (phone, password) =>
    api('/auth/login-password', {
      method: 'POST',
      body: JSON.stringify({ phone, password }),
    }),

  resetPassword: (phone, otp, newPassword) =>
    api('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ phone, otp, newPassword }),
    }),
};

// Tells the server to end this phone's session, then wipes the tokens from the phone.
// Never blocks logout: if the server cannot be reached the phone is still logged out.
export async function logout() {
  try {
    const refreshToken = await getRefreshToken();
    if (refreshToken) {
      await api('/auth/logout', {
        method: 'POST',
        noRefresh: true,
        body: JSON.stringify({ refreshToken }),
      });
    }
  } catch {
    // ignore
  }
  await clearToken();
}

export const bannerApi = {
  list: () => api('/banners'),
};



export const userApi = {
  me: () => api('/user/me'),

  setPassword: (password, currentPassword) =>
    api('/user/set-password', {
      method: 'POST',
      body: JSON.stringify({ password, currentPassword }),
    }),

  logoutAll: () =>
    api('/user/logout-all', { method: 'POST', body: JSON.stringify({}) }),

  deleteMe: () =>
    api('/user/me', {
      method: 'DELETE',
      body: JSON.stringify({ confirm: 'DELETE' }),
    }),

  getBank: () => api('/user/bank'),

  saveBank: (payload) =>
    api('/user/bank', { method: 'PUT', body: JSON.stringify(payload) }),

  deleteBank: () => api('/user/bank', { method: 'DELETE' }),

  updateProfile: (payload) =>
    api('/user/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
    
    referral: (referralCode) =>
  api('/user/apply-referral', {
    method: 'POST',
    body: JSON.stringify({
      referralCode,
    }),
  }),

skipReferral: () =>
  api('/user/skip-referral', {
    method: 'POST',
  }),
  
  submitProfile: async (payload, files = {}) => {
    const form = new FormData();

    // Normal fields
    Object.entries(payload).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        form.append(key, String(value));
      }
    });

    // Image/document files
    Object.entries(files).forEach(([field, file]) => {
      if (!file?.uri) return;

      const expoFile = new File(file.uri);

      form.append(field, expoFile);
    });

    return api('/user/profile', {
      method: 'POST',
      body: form,
    });
  },
};

export const policyApi = {
  myPolicy: () => api('/policy/my-policy'),

  myScratchCard: () =>
    api('/policy/my-scratch-card'),

  scratch: () =>
    api('/policy/scratch', {
      method: 'POST',
    }),

  history: () =>
    api('/policy/scratch-history'),

  // Short-lived (2 min) link to download the user's own policy PDF
  downloadLink: () =>
    api('/policy/my-policy/download-link'),
};