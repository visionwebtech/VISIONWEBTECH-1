import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export const SUPABASE_URL = 'https://mwznwyktcqrohvsqopmb.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_H5u-fnIx6xuT7EqlYMQh2g_vDaPU3ZR';
export const ADMIN_EMAIL = 'visionwebtech.info@gmail.com';
export const ORDER_STATUSES = ['Pending', 'In Review', 'Confirmed', 'In Progress', 'Completed', 'Cancelled'];

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true
  }
});

export function normalizeEmail(value = '') {
  return String(value).trim().toLowerCase();
}

export function isAuthorizedAdminEmail(value = '') {
  return normalizeEmail(value) === ADMIN_EMAIL;
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error) throw error;
  return data.user ?? null;
}

export async function getCurrentSession() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session ?? null;
}

export async function signOutUser() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function requireAdminUser({ redirectTo = 'admin-login.html', allowStay = false } = {}) {
  const user = await getCurrentUser();
  if (!user || !isAuthorizedAdminEmail(user.email)) {
    if (user && !isAuthorizedAdminEmail(user.email)) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    if (!allowStay) {
      window.location.href = `${redirectTo}?reason=unauthorized`;
    }
    return null;
  }
  return user;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

export function getOrderDisplay(order = {}) {
  return {
    id: order.id ?? order.order_id ?? null,
    fullName: order.full_name ?? order.name ?? order.customer_name ?? '—',
    email: order.email ?? order.customer_email ?? '—',
    phone: order.phone ?? order.whatsapp ?? order.whatsapp_number ?? '—',
    businessName: order.business_name ?? order.business ?? '—',
    service: order.website_type ?? order.service ?? order.website_service ?? '—',
    packageName: order.package ?? order.package_name ?? order.plan ?? '—',
    requirements: order.requirements ?? order.message ?? order.notes ?? '—',
    status: order.status ?? 'Pending',
    createdAt: order.created_at ?? order.createdAt ?? null
  };
}

// Future customer auth, Google login and purchase history modules can share this client.
