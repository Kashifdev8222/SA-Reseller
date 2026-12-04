import type { PostgrestError } from '@supabase/supabase-js';
import { AppError } from '../middleware/error.js';

const messages: Record<string, { status: number; message: string }> = {
  INSUFFICIENT_STOCK: { status: 409, message: 'Not enough stock is available.' },
  NOT_CONFIGURED: { status: 409, message: 'This action needs a setting that has not been chosen.' },
  NOT_FOUND: { status: 404, message: 'That record was not found.' },
  CONFLICT: { status: 409, message: 'That record can no longer be changed.' },
  FORBIDDEN: { status: 403, message: 'You do not have permission for this action.' },
  VALIDATION_ERROR: { status: 400, message: 'The request is not valid.' },
  INVALID_STATUS: { status: 409, message: 'That status change is not allowed.' },
};

export function throwRpc(error: PostgrestError): never {
  const code = Object.keys(messages).find((name) => error.message.includes(name));
  if (code) {
    const mapped = messages[code];
    const after = error.message.slice(error.message.indexOf(code) + code.length).replace(/^[:\s]+/, '').trim();
    throw new AppError(mapped.status, code, after || mapped.message);
  }
  throw new AppError(409, 'CONFLICT', 'The stock change could not be saved.');
}
