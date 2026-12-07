import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGINS: z.string().default('http://localhost:5173,http://localhost:5174'),
  SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional().or(z.literal('')),
  DATABASE_URL: z.string().optional().or(z.literal('')),
  STRIPE_SECRET_KEY: z.string().optional().or(z.literal('')),
  STRIPE_WEBHOOK_SECRET: z.string().optional().or(z.literal('')),
});

export type ApiEnv = {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  corsOrigins: string[];
  supabaseUrl: string | null;
  supabaseServiceRoleKey: string | null;
  databaseUrl: string | null;
  stripeSecretKey: string | null;
  stripeWebhookSecret: string | null;
};

export function loadEnv(source: NodeJS.ProcessEnv = process.env): ApiEnv {
  const parsed = envSchema.parse(source);
  const supabaseUrl = parsed.SUPABASE_URL?.trim() || null;
  const supabaseServiceRoleKey = parsed.SUPABASE_SERVICE_ROLE_KEY?.trim() || null;
  const databaseUrl = parsed.DATABASE_URL?.trim() || null;
  const stripeSecretKey = parsed.STRIPE_SECRET_KEY?.trim() || null;
  const stripeWebhookSecret = parsed.STRIPE_WEBHOOK_SECRET?.trim() || null;

  if (parsed.NODE_ENV === 'production' && (!supabaseUrl || !supabaseServiceRoleKey)) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required in production');
  }

  return {
    nodeEnv: parsed.NODE_ENV,
    port: parsed.PORT,
    corsOrigins: parsed.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    supabaseUrl,
    supabaseServiceRoleKey,
    databaseUrl,
    stripeSecretKey,
    stripeWebhookSecret,
  };
}
