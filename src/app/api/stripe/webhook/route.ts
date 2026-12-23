import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { readBody, RequestBodyTooLarge } from "@/lib/requestBody";
import { createSupabaseAdmin } from "@/lib/weetServer";
import { bindBillingCustomer, getBillingLink, getLiveStripe, getStripe, hasActiveWeetSubscription, isWeetSubscription } from "@/lib/stripeServer";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature) return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  if (!secret) return NextResponse.json({ error: "Webhook unavailable" }, { status: 503 });

  let event: Stripe.Event;
  try {
    const payload = await readBody(request, 512 * 1024);
    event = getStripe().webhooks.constructEvent(Buffer.from(payload), signature, secret);
  } catch (error) {
    return NextResponse.json({ error: "Invalid webhook" }, { status: error instanceof RequestBodyTooLarge ? 413 : 400 });
  }

  if (!event.livemode) return NextResponse.json({ received: true });

  try {
    const stripe = getLiveStripe();
    let subscription: Stripe.Subscription;
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        if (session.mode !== "subscription" || typeof session.subscription !== "string" ||
          !["paid", "no_payment_required"].includes(session.payment_status)) {
          return NextResponse.json({ received: true });
        }
        subscription = await stripe.subscriptions.retrieve(session.subscription);
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        subscription = event.data.object;
        break;
      default:
        return NextResponse.json({ received: true });
    }

    const userId = subscription.metadata.userId;
    const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
    if (!subscription.livemode || !userId || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(userId) || !isWeetSubscription(subscription)) {
      return NextResponse.json({ received: true });
    }

    const admin = createSupabaseAdmin();
    const linked = await getBillingLink(admin, userId);
    if (linked && linked !== customerId) return NextResponse.json({ received: true });
    if (!linked) {
      const { data, error } = await admin.auth.admin.getUserById(userId);
      if (error && error.status !== 404) throw error;
      const customer = await stripe.customers.retrieve(customerId);
      const email = data.user?.email_confirmed_at && data.user.email?.toLowerCase();
      if (customer.deleted || !email || customer.email?.toLowerCase() !== email) {
        return NextResponse.json({ received: true });
      }
      await bindBillingCustomer(admin, userId, customerId);
    }

    const checkedAt = new Date().toISOString();
    const subscribed = await hasActiveWeetSubscription(stripe, customerId);
    const { error } = await admin.rpc("weet_sync_subscription", {
      stripe_customer: customerId, subscribed, checked_at: checkedAt,
    });
    if (error) throw error;
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Weet Stripe webhook failed:", event.type, error instanceof Error ? error.name : "upstream error");
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
