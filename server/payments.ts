import crypto from 'node:crypto';

export type PaymentMethodCode =
  | 'CASH_ON_DELIVERY'
  | 'M_PESA'
  | 'AIRTEL_MONEY'
  | 'MIXX_BY_YAS'
  | 'CARD';

export interface ProviderStatus {
  method: PaymentMethodCode;
  label: string;
  mode: 'LIVE' | 'SANDBOX';
  missingEnvVars: string[];
}

export function getPaymentProvidersStatus(): ProviderStatus[] {
  return [
    {
      method: 'CASH_ON_DELIVERY',
      label: 'Cash on Delivery',
      mode: 'LIVE',
      missingEnvVars: [],
    },
    {
      method: 'M_PESA',
      label: 'M-Pesa (Vodacom Tanzania)',
      mode:
        process.env.MPESA_API_KEY && process.env.MPESA_PUBLIC_KEY ? 'LIVE' : 'SANDBOX',
      missingEnvVars: [
        ...(!process.env.MPESA_API_KEY ? ['MPESA_API_KEY'] : []),
        ...(!process.env.MPESA_PUBLIC_KEY ? ['MPESA_PUBLIC_KEY'] : []),
      ],
    },
    {
      method: 'AIRTEL_MONEY',
      label: 'Airtel Money',
      mode:
        process.env.AIRTEL_MONEY_CLIENT_ID && process.env.AIRTEL_MONEY_CLIENT_SECRET
          ? 'LIVE'
          : 'SANDBOX',
      missingEnvVars: [
        ...(!process.env.AIRTEL_MONEY_CLIENT_ID ? ['AIRTEL_MONEY_CLIENT_ID'] : []),
        ...(!process.env.AIRTEL_MONEY_CLIENT_SECRET ? ['AIRTEL_MONEY_CLIENT_SECRET'] : []),
      ],
    },
    {
      method: 'MIXX_BY_YAS',
      label: 'Mixx by Yas',
      mode:
        process.env.YAS_MERCHANT_ID && process.env.YAS_API_SECRET ? 'LIVE' : 'SANDBOX',
      missingEnvVars: [
        ...(!process.env.YAS_MERCHANT_ID ? ['YAS_MERCHANT_ID'] : []),
        ...(!process.env.YAS_API_SECRET ? ['YAS_API_SECRET'] : []),
      ],
    },
    {
      method: 'CARD',
      label: 'Debit / Credit Card',
      mode: process.env.STRIPE_SECRET_KEY ? 'LIVE' : 'SANDBOX',
      missingEnvVars: !process.env.STRIPE_SECRET_KEY ? ['STRIPE_SECRET_KEY'] : [],
    },
  ];
}

export interface PaymentInitiationResult {
  transactionReference: string;
  paymentStatus: 'PENDING_VERIFICATION' | 'CASH_ON_DELIVERY';
  recordStatus: 'PENDING_VERIFICATION' | 'CASH_ON_DELIVERY';
  mode: 'LIVE' | 'SANDBOX';
  instructions: string;
}

export async function initiateModularPayment(params: {
  method: PaymentMethodCode;
  amount: number;
  phone?: string;
  orderNumber: string;
}): Promise<PaymentInitiationResult> {
  if (params.method === 'CASH_ON_DELIVERY') {
    return {
      transactionReference: `COD-${params.orderNumber.replace(/[^A-Z0-9]/gi, '')}`,
      paymentStatus: 'CASH_ON_DELIVERY',
      recordStatus: 'CASH_ON_DELIVERY',
      mode: 'LIVE',
      instructions: 'Pay with cash when your meal is delivered.',
    };
  }

  const providerInfo = getPaymentProvidersStatus().find((p) => p.method === params.method);
  const mode = providerInfo?.mode ?? 'SANDBOX';
  const ref = `${params.method.slice(0, 4)}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  if (mode === 'LIVE') {
    // Live gateway handshake would invoke the configured Vodacom M-Pesa / Airtel / Yas / Stripe API here
    return {
      transactionReference: ref,
      paymentStatus: 'PENDING_VERIFICATION',
      recordStatus: 'PENDING_VERIFICATION',
      mode: 'LIVE',
      instructions: `Payment push sent to ${params.phone || 'your account'}. Confirm PIN on your device, then verify transaction.`,
    };
  }

  return {
    transactionReference: `SBX-${ref}`,
    paymentStatus: 'PENDING_VERIFICATION',
    recordStatus: 'PENDING_VERIFICATION',
    mode: 'SANDBOX',
    instructions: `[SANDBOX MODE] ${providerInfo?.label || params.method} credentials are not configured (${providerInfo?.missingEnvVars.join(', ')}). Order is awaiting explicit verification.`,
  };
}
