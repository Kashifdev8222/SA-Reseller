import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import type { ApiEnv } from './env.js';
import { getServiceClient } from './supabase.js';
import { AppError } from '../middleware/error.js';

export async function beginIdempotency(env: ApiEnv, req: Request, profileId: string, body: unknown) {
  const key = req.header('idempotency-key')?.trim();
  if (!key) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Add an Idempotency-Key header and retry.');
  }
  const requestHash = createHash('sha256').update(JSON.stringify(body)).digest('hex');
  const supabase = getServiceClient(env);
  const { data, error } = await supabase
    .from('idempotency_keys')
    .select('request_hash, response_status, response_body')
    .eq('profile_id', profileId)
    .eq('route', req.path)
    .eq('key', key)
    .maybeSingle();
  if (error) throw new AppError(409, 'CONFLICT', 'The request could not be checked.');
  if (data) {
    if (data.request_hash !== requestHash) {
      throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This Idempotency-Key was already used for a different request.');
    }
    if (data.response_status && data.response_body) {
      return { key, requestHash, replay: data.response_body as unknown, status: data.response_status as number };
    }
  }
  return { key, requestHash, replay: null as unknown, status: 0 };
}

export async function finishIdempotency(
  env: ApiEnv,
  req: Request,
  profileId: string,
  key: string,
  requestHash: string,
  status: number,
  body: unknown,
  res: Response,
) {
  const supabase = getServiceClient(env);
  await supabase.from('idempotency_keys').upsert(
    {
      profile_id: profileId,
      route: req.path,
      key,
      request_hash: requestHash,
      response_status: status,
      response_body: body,
    },
    { onConflict: 'profile_id,route,key' },
  );
  res.status(status).json(body);
}
