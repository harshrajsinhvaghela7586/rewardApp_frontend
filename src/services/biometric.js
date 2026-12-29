import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

/*
 * Optional fingerprint / face / screen-lock unlock for the app.
 *
 * This is an APP LOCK: the user stays logged in (30-day refresh token) and, when the
 * option is ON, the app asks for fingerprint / face / phone PIN when it is opened or
 * comes back after more than LOCK_AFTER_MS in the background.
 * Users who never set a password can still use the app this way.
 */

const FLAG_KEY = 'biometricLock';

export const LOCK_AFTER_MS = 60 * 1000;

// Phone has fingerprint / face / PIN / pattern set up?
export async function biometricAvailable() {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    return !!(hasHardware && enrolled);
  } catch {
    return false;
  }
}

export async function biometricEnabled() {
  try {
    return (await SecureStore.getItemAsync(FLAG_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setBiometricEnabled(on) {
  if (on) await SecureStore.setItemAsync(FLAG_KEY, '1');
  else await SecureStore.deleteItemAsync(FLAG_KEY).catch(() => {});
}

// Shows the system prompt. Returns true only when the user really passed it.
export async function authenticate(message = 'Unlock Vinsure') {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: message,
      cancelLabel: 'Cancel',
      // allow phone PIN / pattern when fingerprint or face fails
      disableDeviceFallback: false,
    });
    return result.success === true;
  } catch {
    return false;
  }
}
