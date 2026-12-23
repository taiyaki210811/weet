import { NextResponse } from "next/server";
import { ApiError, limitRequests, withWeetUser } from "@/lib/weetServer";
import {
  bindBillingCustomer, findLegacyCustomer, getBillingLink, getBillingOrigin, getPriceId,
  getLiveStripe, getVerifiedEmail, hasActiveWeetSubscription,
} from "@/lib/stripeServer";

export const POST = withWeetUser(async (_request, user, admin) => {
  const email = getVerifiedEmail(user);
  await limitRequests(admin, "checkout", user.id, 6, 300);
  const stripe = getLiveStripe();
  const price = getPriceId();
  let customer = await getBillingLink(admin, user.id);
  if (!customer) {
    const legacy = await findLegacyCustomer(stripe, user);
    const id = legacy ?? (await stripe.customers.create({
      email, metadata: { weetUserId: user.id },
    }, { idempotencyKey: `weet-customer-${user.id}` })).id;
    customer = await bindBillingCustomer(admin, user.id, id);
  }
  if (await hasActiveWeetSubscription(stripe, customer)) {
    throw new ApiError(409, "既に有効なPROプランがあります。Stripe管理画面から確認してください。");
  }

  const origin = getBillingOrigin();
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: user.id,
    allow_promotion_codes: true,
    line_items: [{ price, quantity: 1 }],
    metadata: { userId: user.id },
    subscription_data: { metadata: { userId: user.id } },
    success_url: `${origin}/?checkout=success`,
    cancel_url: `${origin}/?checkout=cancel`,
  }, { idempotencyKey: `weet-checkout-${user.id}-${price}-${Math.floor(Date.now() / 300_000)}` });
  if (!session.url) throw new ApiError(502, "決済画面を開けませんでした。");
  return NextResponse.json({ url: session.url });
});
