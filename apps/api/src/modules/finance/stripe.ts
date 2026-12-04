import { getServiceClient } from '../../lib/supabase.js';
import { throwRpc } from '../../lib/rpc.js';
import type { ApiEnv } from '../../lib/env.js';
import { AppError } from '../../middleware/error.js';
import type { Request, Response } from 'express';
import Stripe from 'stripe';

function client(secret: string) {
  return new Stripe(secret);
}

function purchaseIdFrom(metadata: Stripe.Metadata | null | undefined) {
  const value = metadata?.purchaseId?.trim();
  return value || null;
}

function intentId(value: string | Stripe.PaymentIntent | null | undefined) {
  if (!value) return null;
  return typeof value === 'string' ? value : value.id;
}

async function releaseHold(env: ApiEnv, purchaseId: string, reason: 'expired' | 'payment_failed' | 'cancelled') {
  const supabase = getServiceClient(env);
  const { error } = await supabase.rpc('release_wholesale_checkout', {
    p_purchase_id: purchaseId,
    p_reason: reason,
  });
  if (error) throwRpc(error);
}

async function applyPaid(env: ApiEnv, purchaseId: string, amountMinor: number, reference: string) {
  const supabase = getServiceClient(env);
  const stripe = client(env.stripeSecretKey!);
  const { data, error } = await supabase.rpc('apply_verified_wholesale_payment', {
    p_purchase_id: purchaseId,
    p_amount_minor: amountMinor,
    p_provider_reference: reference,
    p_captured: true,
    p_actor_profile_id: null,
  });
  if (error) throwRpc(error);
  await supabase.from('payments').update({ provider_code: 'stripe' }).eq('provider_reference', reference);

  const result = data as { refundStatus?: string | null };
  if (result?.refundStatus === 'required') {
    try {
      await stripe.refunds.create({ payment_intent: reference });
    } catch (refundError) {
      const message = refundError instanceof Error ? refundError.message : '';
      if (!/already been refunded/i.test(message)) throw refundError;
    }
    const payment = await supabase.from('payments').select('id').eq('provider_reference', reference).maybeSingle();
    if (payment.data?.id) {
      await supabase.from('refunds').update({ status: 'completed' }).eq('payment_id', payment.data.id).eq('status', 'required');
    }
  }
}

export async function handleStripeEvent(env: ApiEnv, req: Request, res: Response) {
  if (!env.stripeSecretKey || !env.stripeWebhookSecret) {
    throw new AppError(409, 'NOT_CONFIGURED', 'Stripe is not configured, so a payment cannot be verified.');
  }

  const signature = req.header('stripe-signature');
  if (!signature || !Buffer.isBuffer(req.body)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'The payment notification could not be verified.');
  }

  let event: Stripe.Event;
  try {
    event = client(env.stripeSecretKey).webhooks.constructEvent(req.body, signature, env.stripeWebhookSecret);
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'The payment notification could not be verified.');
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    if (session.payment_status === 'paid') {
      const purchaseId = purchaseIdFrom(session.metadata);
      const reference = intentId(session.payment_intent);
      if (!purchaseId || !reference || session.amount_total == null) {
        throw new AppError(400, 'VALIDATION_ERROR', 'The Stripe payment is missing the purchase or the amount.');
      }
      await applyPaid(env, purchaseId, session.amount_total, reference);
    }
  } else if (event.type === 'checkout.session.expired' || event.type === 'checkout.session.async_payment_failed') {
    const purchaseId = purchaseIdFrom(event.data.object.metadata);
    if (purchaseId) await releaseHold(env, purchaseId, event.type === 'checkout.session.expired' ? 'expired' : 'payment_failed');
  } else if (event.type === 'payment_intent.payment_failed' || event.type === 'payment_intent.canceled') {
    const purchaseId = purchaseIdFrom(event.data.object.metadata);
    if (purchaseId) await releaseHold(env, purchaseId, 'payment_failed');
  }

  res.json({ received: true });
}

export async function openStripeCheckout(env: ApiEnv, purchaseId: string, grossMinor: number) {
  const stripe = client(env.stripeSecretKey!);
  const origin = env.corsOrigins[0] ?? 'http://localhost:5173';
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    client_reference_id: purchaseId,
    success_url: `${origin}/app/orders?payment=paid`,
    cancel_url: `${origin}/app/orders?payment=cancelled`,
    metadata: { purchaseId },
    payment_intent_data: { metadata: { purchaseId } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'gbp',
          unit_amount: grossMinor,
          product_data: { name: 'RA Reseller wholesale order' },
        },
      },
    ],
  });
  return session.url;
}
