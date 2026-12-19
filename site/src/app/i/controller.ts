import type { InvitationView, ViewResult } from '@/lib/types';

// The invitation page as a tiny state machine, kept free of React so it can be tested.
// A new link always clears the previous party before anything else renders, and a late
// answer for an older link is ignored.

export type Phase = 'waiting' | 'ready' | 'invalid' | 'offline' | 'none' | 'slow';
export type InviteState = { phase: Phase; view: InvitationView | null; seq: number; pending: 'secret' | 'session' | null };
export type Outcome = ViewResult | 'offline';

export function initialState(cached: InvitationView | null): InviteState {
  return cached ? { phase: 'ready', view: cached, seq: 0, pending: null } : { phase: 'waiting', view: null, seq: 0, pending: null };
}

export function newLink(s: InviteState): InviteState {
  return { phase: 'waiting', view: null, seq: s.seq + 1, pending: 'secret' };
}

export function revalidate(s: InviteState): InviteState {
  return { ...s, seq: s.seq + 1, pending: 'session' };
}

export function settle(s: InviteState, seq: number, r: Outcome): InviteState {
  if (seq !== s.seq) return s;
  if (r === 'offline') {
    if (s.pending === 'session' && s.view) return { ...s, phase: 'ready', pending: null };
    return { phase: 'offline', view: null, seq, pending: s.pending };
  }
  if (r.ok) return { phase: 'ready', view: r, seq, pending: null };
  const phase: Phase = r.reason === 'slow-down' ? 'slow' : r.reason === 'none' ? 'none' : 'invalid';
  return { phase, view: null, seq, pending: null };
}
