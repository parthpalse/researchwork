// Parent PIN: keeps a child in kid mode. Stored on this device only, as a SHA-256 hash
// tied to the account. It is a child lock, not account security: the account itself is
// protected by the Supabase password, and the server checks every request.

const PIN_LENGTH = 4;
const pinKey = (userId: string) => `nutriscan:parentPin:${userId}`;

async function hashPin(userId: string, pin: string): Promise<string> {
  const data = new TextEncoder().encode(`${userId}:${pin}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hasPin(userId: string): boolean {
  try {
    return !!localStorage.getItem(pinKey(userId));
  } catch {
    return false;
  }
}

export async function savePin(userId: string, pin: string): Promise<void> {
  localStorage.setItem(pinKey(userId), await hashPin(userId, pin));
}

export async function checkPin(userId: string, pin: string): Promise<boolean> {
  try {
    const stored = localStorage.getItem(pinKey(userId));
    return !!stored && stored === (await hashPin(userId, pin));
  } catch {
    return false;
  }
}

export function clearPin(userId: string): void {
  try {
    localStorage.removeItem(pinKey(userId));
  } catch {
    // nothing stored
  }
}

export { PIN_LENGTH };
