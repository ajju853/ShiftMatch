import { Message } from '../types/api';

/** BH-32: server error frames ({error:{...}}) are not chat messages. */
export const isChatMessageFrame = (value: unknown): value is Message => {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const m = value as Record<string, unknown>;
  return (
    typeof m.id === 'string' &&
    typeof m.match_id === 'string' &&
    typeof m.body === 'string' &&
    typeof m.sender_id === 'string'
  );
};
