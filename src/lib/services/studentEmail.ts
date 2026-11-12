// src/lib/services/studentEmail.ts
// Only addresses on this exact university domain can register, log in, or get codes.
// The domain is intentionally not mentioned in any error message.
export const UNIVERSITY_EMAIL_DOMAIN = 'fa-hists.edu.eg';

export function normalizeEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function isUniversityEmail(email: string): boolean {
  const e = normalizeEmail(email);
  const at = e.lastIndexOf('@');
  if (at < 1) return false;
  const local = e.slice(0, at);
  const domain = e.slice(at + 1);
  return domain === UNIVERSITY_EMAIL_DOMAIN && /^[a-z0-9._%+-]{1,64}$/.test(local);
}

// Role comes from the part before @:
//   digits only (e.g. 20230145@...) -> STUDENT
//   anything with letters (e.g. ahmed.gaber@...) -> INSTRUCTOR (doctor)
export function roleForUniversityEmail(email: string): 'STUDENT' | 'INSTRUCTOR' {
  const local = normalizeEmail(email).split('@')[0] ?? '';
  return /^\d+$/.test(local) ? 'STUDENT' : 'INSTRUCTOR';
}

// Login only: the university domain, plus any address listed in EXTRA_LOGIN_EMAILS (comma-separated,
// for test accounts). Registration and codes still use the university domain only.
export function isLoginAllowed(email: string): boolean {
  if (isUniversityEmail(email)) return true;
  const extra = (process.env.EXTRA_LOGIN_EMAILS || '').split(',').map(normalizeEmail).filter(Boolean);
  return extra.includes(normalizeEmail(email));
}

export const GENERIC_AUTH_ERROR = 'البريد أو كلمة المرور غير صحيحة';
export const GENERIC_CODE_MESSAGE = 'لو البيانات صحيحة، هيوصلك كود تفعيل جديد على بريدك خلال دقائق.';
