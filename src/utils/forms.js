// Shared form rules. The server uses the same rules (backend/src/middlewares/validate.js).

export const NAME_MAX = 60;
export const EMAIL_MAX = 254;

export const validName = (v) => /^[A-Za-z .'-]{2,60}$/.test(String(v || '').trim());
export const validEmail = (v) => String(v || '').length <= EMAIL_MAX && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ''));
export const validPhone = (v) => /^[0-9]{10}$/.test(String(v || ''));
export const validIfsc = (v) => /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(v || '').trim().toUpperCase());
export const validAccount = (v) => /^[0-9]{9,18}$/.test(String(v || ''));
export const validUpi = (v) => /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,30}$/.test(String(v || '').trim());

// Typing helpers (keep the value clean while the user types)
export const digitsOnly = (v, max) => String(v || '').replace(/\D/g, '').slice(0, max);
export const lettersOnly = (v) => String(v || '').replace(/[^A-Za-z .'-]/g, '').slice(0, NAME_MAX);

export const nameMessage = (v, what = 'name') => {
  const t = String(v || '').trim();
  if (!t) return `Enter ${what}`;
  if (t.length < 2) return `${what[0].toUpperCase()}${what.slice(1)} must be at least 2 letters`;
  if (!validName(t)) return `${what[0].toUpperCase()}${what.slice(1)} can have letters, spaces, . ' - only`;
  return '';
};
export const phoneMessage = (v) => (!v ? 'Enter the 10-digit mobile number' : !validPhone(v) ? 'Mobile number must be exactly 10 digits' : '');
export const emailMessage = (v) => {
  const t = String(v || '').trim();
  if (!t) return 'Enter your email address';
  return validEmail(t) ? '' : 'Enter a valid email address (for example name@gmail.com)';
};

/*
 * checks: [[fieldKey, errorMessageOrEmpty], ...] in the order the fields appear on the screen.
 * Returns { errors: {fieldKey: message}, first: key of the first field with a mistake (or null) }.
 */
export function collectErrors(checks) {
  const errors = {};
  let first = null;
  checks.forEach(([key, message]) => {
    if (message) {
      errors[key] = message;
      if (!first) first = key;
    }
  });
  return { errors, first };
}

// Moves the cursor (and the screen) to the first field with a mistake
export function focusFirst(refs, key) {
  const r = key && refs && refs[key];
  if (r && r.current && r.current.focus) r.current.focus();
}
