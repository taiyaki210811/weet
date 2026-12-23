import Stripe from "stripe";
import type { User } from "@supabase/supabase-js";
import { ApiError, type WeetAdmin } from "@/lib/weetServer";

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Missing Stripe configuration");
  return new Stripe(key, { apiVersion: "2026-02-25.clover" as Stripe.LatestApiVersion });
}

export function getLiveStripe() {
  if (!/^(?:sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY ?? "")) {
    throw new ApiError(503, "本番の決済は現在利用できません。");
  }
  return getStripe();
}

export function getPriceId() {
  const id = process.env.STRIPE_PRO_PRICE_ID || process.env.STRIPE_PRICE_ID || process.env.NEXT_PUBLIC_STRIPE_PRICE_ID;
  if (!id) throw new Error("Missing Stripe price");
  return id;
}

export function getBillingOrigin() {
  return new URL(process.env.WEET_APP_ORIGIN ||
    (process.env.NODE_ENV === "production" ? "https://weet-mu.vercel.app" : "http://localhost:3000")).origin;
}

export function getVerifiedEmail(user: User) {
  if (!user.email || !user.email_confirmed_at) throw new ApiError(403, "確認済みメールアドレスが必要です。");
  return user.email;
}

export function isWeetSubscription(subscription: Stripe.Subscription) {
  return subscription.items.data.some(({ price }) => price.id === getPriceId());
}

export async function getBillingLink(admin: WeetAdmin, userId: string) {
  const { data, error } = await admin.from("weet_stripe_customers")
    .select("customer_id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data?.customer_id as string | undefined;
}

export async function bindBillingCustomer(admin: WeetAdmin, userId: string, customerId: string) {
  const { error } = await admin.from("weet_stripe_customers").insert({
    user_id: userId, customer_id: customerId,
  });
  if (error && error.code !== "23505") throw error;
  const linkedId = await getBillingLink(admin, userId);
  if (linkedId !== customerId) throw new ApiError(409, "決済アカウントの関連付けを確認できません。");
  return customerId;
}

export async function findLegacyCustomer(stripe: Stripe, user: User) {
  const email = getVerifiedEmail(user);
  const customers = await stripe.customers.list({ email, limit: 20 });
  if (customers.has_more) throw new ApiError(409, "決済アカウントを特定できません。");
  const matches: string[] = [];
  for (const customer of customers.data) {
    const subs = await stripe.subscriptions.list({ customer: customer.id, status: "all", limit: 50 });
    if (subs.has_more) throw new ApiError(409, "決済アカウントを特定できません。");
    if (subs.data.some((sub) => sub.metadata.userId === user.id && isWeetSubscription(sub))) matches.push(customer.id);
  }
  if (matches.length > 1) throw new ApiError(409, "決済アカウントを特定できません。");
  return matches[0];
}

export async function hasActiveWeetSubscription(stripe: Stripe, customerId: string) {
  for await (const subscription of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })) {
    if ((subscription.status === "active" || subscription.status === "trialing") && isWeetSubscription(subscription)) return true;
  }
  return false;
}
