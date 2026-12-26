import AsyncStorage from '@react-native-async-storage/async-storage';

export const ORDERS_KEY_PREFIX = '@agrobiostore/orders/';
export const MISSIONS_KEY_PREFIX = '@agrobiostore/missions/';
export const PREVIEW_SESSION_KEY = '@agrobiostore/preview-session';

// Antrean penulisan per key agar pembacaan setelah simpan selalu mendapatkan data terbaru.
const pendingWrites = new Map<string, Promise<void>>();

export function createLocalId(prefix: string): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${timestamp}-${random}`;
}

export async function readLocalList<T>(key: string): Promise<T[]> {
  try {
    await pendingWrites.get(key);
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch (error: unknown) {
    console.warn(`Gagal membaca penyimpanan lokal (${key}):`, error);
    return [];
  }
}

export async function writeLocalList<T>(key: string, items: T[]): Promise<void> {
  const previous = pendingWrites.get(key) ?? Promise.resolve();
  const next = previous
    .catch(() => undefined)
    .then(() => AsyncStorage.setItem(key, JSON.stringify(items)));
  pendingWrites.set(key, next);
  try {
    await next;
  } finally {
    if (pendingWrites.get(key) === next) pendingWrites.delete(key);
  }
}

export interface LocalBucket<T> {
  key: string;
  items: T[];
}

// Membaca seluruh bucket milik semua akun lokal (dipakai Admin untuk melihat semua pesanan).
export async function readLocalBuckets<T>(prefix: string): Promise<Array<LocalBucket<T>>> {
  const keys = (await AsyncStorage.getAllKeys()).filter(key => key.startsWith(prefix));
  if (keys.length === 0) return [];
  await Promise.all(keys.map(key => pendingWrites.get(key)));
  const pairs = await AsyncStorage.multiGet(keys);
  const buckets: Array<LocalBucket<T>> = [];
  for (const [key, raw] of pairs) {
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        buckets.push({ key, items: parsed as T[] });
      }
    } catch (error: unknown) {
      console.warn(`Gagal membaca bucket lokal (${key}):`, error);
    }
  }
  return buckets;
}

export async function readAllLocalItems<T>(prefix: string): Promise<T[]> {
  const buckets = await readLocalBuckets<T>(prefix);
  return buckets.flatMap(bucket => bucket.items);
}
