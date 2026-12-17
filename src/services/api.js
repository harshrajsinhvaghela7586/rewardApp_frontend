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

export const BASE_URL = /\/api$/i.test(RAW_URL) ? RAW_URL : `${RAW_URL}/api`;

// Render free servers can take ~30-50 s to wake up, so allow a generous timeout
const REQUEST_TIMEOUT_MS = 45000;

/* ------------------------------------------------------------------ */
/* Login token: kept in the phone's secure storage (Keychain/Keystore) */
/* ------------------------------------------------------------------ */

const TOKEN_KEY = 'authToken';

export async function saveToken(token) {
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  // remove the old, less secure copy if it exists
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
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

export async function clearToken() {
  await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
}

/* ------------------------------------------------------------------ */
/* HTTP helper                                                          */
/* ------------------------------------------------------------------ */

export async function api(path, options = {}) {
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
  sendOtp: (phone, via = 'sms') =>
    api('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({
        phone,
        via,
      }),
    }),

  resendOtp: (phone, via = 'sms') =>
    api('/auth/resend-otp', {
      method: 'POST',
      body: JSON.stringify({
        phone,
        via,
      }),
    }),

  verifyOtp: (phone, otp) =>
    api('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({
        phone,
        otp,
      }),
    }),
};

export const bannerApi = {
  list: () => api('/banners'),
};



export const userApi = {
  me: () => api('/user/me'),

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