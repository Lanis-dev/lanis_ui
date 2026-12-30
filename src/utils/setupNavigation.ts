import { nativeRoute } from '../platform/links';
import { messagesReturnPath } from './messageRoutes';

// Keep the original module in router state, out of the login URL.
// Agent links use their own issuer validation and never use this fallback.
export function setupReturnPath(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\/(?![\/\\])/.test(value)) return null;
  const path = nativeRoute(value);
  if (!path || /^\/settings\/agents(?:[/?#]|$)/i.test(path)) return null;
  if (/^\/messages(?:[/?#]|$)/.test(path) && !messagesReturnPath(path)) return null;
  return path;
}
