// Peran pengguna untuk Role-Based Access Control (RBAC).
export type UserRole = 'admin' | 'user';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin',
  user: 'Petani (User)',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'Mengelola seluruh pesanan masuk, memproses, menyelesaikan, atau membatalkan pesanan pelanggan.',
  user: 'Berbelanja kebutuhan pertanian dan mengelola pesanan serta agenda perawatan lahannya sendiri.',
};

// Role Supabase diambil dari app_metadata (hanya dapat diubah oleh server/service role),
// bukan dari user_metadata agar pengguna tidak dapat menaikkan perannya sendiri.
export function resolveUserRole(rawRole: unknown): UserRole {
  return rawRole === 'admin' ? 'admin' : 'user';
}
