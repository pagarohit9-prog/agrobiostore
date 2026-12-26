import { supabase } from '@/lib/supabase';
import {
  ORDERS_KEY_PREFIX,
  createLocalId,
  readAllLocalItems,
  readLocalBuckets,
  readLocalList,
  writeLocalList,
} from '@/lib/localDatabase';
import type { CreateOrderInput, OrderRecord, OrderStatus } from '@/types/order';

function requireSupabase() {
  if (!supabase) throw new Error('Supabase belum dikonfigurasi. Periksa file .env.');
  return supabase;
}

const localOrdersKey = (userId: string) => `${ORDERS_KEY_PREFIX}${userId}`;

function sortNewestFirst(orders: OrderRecord[]): OrderRecord[] {
  return [...orders].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

// SELECT: mengambil pesanan milik user yang sedang login.
// Tanpa .env Supabase (mode preview lokal), data tetap tersimpan permanen di AsyncStorage perangkat.
export async function getMyOrders(userId: string): Promise<OrderRecord[]> {
  if (!supabase) {
    return sortNewestFirst(await readLocalList<OrderRecord>(localOrdersKey(userId)));
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as OrderRecord[];
}

// INSERT: user_id selalu berasal dari session Supabase, bukan input bebas dari form.
export async function createOrder(input: CreateOrderInput): Promise<OrderRecord> {
  if (!supabase) {
    const order: OrderRecord = {
      id: createLocalId('ord'),
      user_id: input.userId,
      buyer_name: input.buyerName,
      delivery_address: input.deliveryAddress,
      payment_method: input.paymentMethod,
      items: input.items,
      total_amount: input.totalAmount,
      status: 'Menunggu',
      created_at: new Date().toISOString(),
    };
    const current = await readLocalList<OrderRecord>(localOrdersKey(input.userId));
    await writeLocalList(localOrdersKey(input.userId), [order, ...current]);
    return order;
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .insert({
      user_id: input.userId,
      buyer_name: input.buyerName,
      delivery_address: input.deliveryAddress,
      payment_method: input.paymentMethod,
      items: input.items,
      total_amount: input.totalAmount,
      status: 'Menunggu',
    })
    .select('*')
    .single();

  if (error) throw error;
  return data as OrderRecord;
}

// UPDATE: pemilik pesanan dapat membatalkan pesanannya sendiri.
export async function updateMyOrderStatus(
  orderId: string,
  userId: string,
  status: OrderStatus,
): Promise<OrderRecord> {
  if (!supabase) {
    const key = localOrdersKey(userId);
    const current = await readLocalList<OrderRecord>(key);
    const target = current.find(order => order.id === orderId);
    if (!target) throw new Error('Pesanan tidak ditemukan pada penyimpanan lokal.');
    const updated: OrderRecord = { ...target, status };
    await writeLocalList(key, current.map(order => (order.id === orderId ? updated : order)));
    return updated;
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) throw error;
  return data as OrderRecord;
}

// DELETE: penghapusan tetap dibatasi oleh user_id dan kebijakan RLS.
export async function deleteMyOrder(orderId: string, userId: string): Promise<void> {
  if (!supabase) {
    const key = localOrdersKey(userId);
    const current = await readLocalList<OrderRecord>(key);
    await writeLocalList(key, current.filter(order => order.id !== orderId));
    return;
  }

  const client = requireSupabase();
  const { error } = await client
    .from('orders')
    .delete()
    .eq('id', orderId)
    .eq('user_id', userId);

  if (error) throw error;
}

// ============================================================================
// RBAC ADMIN: hanya dipanggil dari Panel Admin (route dilindungi Stack.Protected).
// Pada Supabase, policy RLS "Admins can read/update all orders" membatasi akses
// berdasarkan klaim app_metadata.role = 'admin' di JWT.
// ============================================================================
export async function getAllOrdersForAdmin(): Promise<OrderRecord[]> {
  if (!supabase) {
    return sortNewestFirst(await readAllLocalItems<OrderRecord>(ORDERS_KEY_PREFIX));
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as OrderRecord[];
}

export async function updateOrderStatusAsAdmin(
  orderId: string,
  status: OrderStatus,
): Promise<OrderRecord> {
  if (!supabase) {
    const buckets = await readLocalBuckets<OrderRecord>(ORDERS_KEY_PREFIX);
    for (const bucket of buckets) {
      const target = bucket.items.find(order => order.id === orderId);
      if (!target) continue;
      const updated: OrderRecord = { ...target, status };
      await writeLocalList(
        bucket.key,
        bucket.items.map(order => (order.id === orderId ? updated : order)),
      );
      return updated;
    }
    throw new Error('Pesanan tidak ditemukan pada penyimpanan lokal.');
  }

  const client = requireSupabase();
  const { data, error } = await client
    .from('orders')
    .update({ status })
    .eq('id', orderId)
    .select('*')
    .single();

  if (error) throw error;
  return data as OrderRecord;
}

export interface AdminOrderSummary {
  totalOrders: number;
  totalRevenue: number;
  byStatus: Record<OrderStatus, number>;
}

// Fungsi + loop manual (Modul 1) untuk merangkum seluruh pesanan pada Panel Admin.
export function summarizeOrders(orders: OrderRecord[]): AdminOrderSummary {
  const byStatus: Record<OrderStatus, number> = {
    Menunggu: 0,
    Diproses: 0,
    Selesai: 0,
    Dibatalkan: 0,
  };
  let totalRevenue = 0;

  for (let index = 0; index < orders.length; index += 1) {
    const order = orders[index];
    byStatus[order.status] += 1;
    if (order.status !== 'Dibatalkan') {
      totalRevenue += Number(order.total_amount);
    }
  }

  return {
    totalOrders: orders.length,
    totalRevenue,
    byStatus,
  };
}
