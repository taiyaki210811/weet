import { NextResponse } from "next/server";
import { ApiError, limitRequests, withWeetUser } from "@/lib/weetServer";
import { bindBillingCustomer, findLegacyCustomer, getBillingLink, getBillingOrigin, getLiveStripe, getVerifiedEmail } from "@/lib/stripeServer";

export const POST = withWeetUser(async (_request, user, admin) => {
  getVerifiedEmail(user);
  await limitRequests(admin, "portal", user.id, 8, 300);
  const stripe = getLiveStripe();
  let customer = await getBillingLink(admin, user.id);
  if (!customer) {
    const legacy = await findLegacyCustomer(stripe, user);
    if (!legacy) throw new ApiError(404, "このアカウントに紐付くStripeの契約が見つかりません。");
    customer = await bindBillingCustomer(admin, user.id, legacy);
  }

  const session = await stripe.billingPortal.sessions.create({ customer, return_url: getBillingOrigin() });
  return NextResponse.json({ url: session.url });
});
