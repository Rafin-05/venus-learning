// Avatar helpers shared by every place a profile picture is rendered.
// Uploaded pictures are stored as same-origin relative URLs
// (`/api/uploads/<id>/content/`); older accounts may still hold the
// absolute FRONTEND_URL form. Only load a URL the browser can actually
// fetch from the page origin, and never render a broken image.

export function avatarSource(value?: string | null): string {
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//')) return value;
  try {
    const parsed = new URL(value);
    if (parsed.protocol === 'https:') return value;
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) return value;
  } catch {
    return '';
  }
  return '';
}

// First letters of the person's name — never role initials.
export function nameInitials(fullName?: string | null): string {
  const words = (fullName || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
