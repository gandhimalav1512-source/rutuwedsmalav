// Shapes the server sends to one validated invitation. Nothing here is secret on its own,
// and the browser only ever receives the events that invitation may see.

export type EventSummary = {
  code: string;
  name: string;
  when: string;
};

export type EventDetail = EventSummary & {
  dateLine: string;
  timeLine: string;
  venue: { name: string; address: string; confirmed: boolean; directions: string } | null;
  about: string | null;
  calendar: { ics: string; google: string };
  changed: { at: string; text: string } | null;
};

export type TodayCard = {
  state: 'now' | 'next';
  name: string;
  timeLine: string;
  directions: string | null;
};

export type InvitationView = {
  ok: true;
  salutation: string;
  welcome: string;
  note: string | null;
  whenWhere: string;
  events: EventDetail[];
  single: string | null;
  today: TodayCard | null;
  sample: boolean;
};

export type ViewResult = InvitationView | { ok: false; reason: 'invalid' | 'none' | 'slow-down' };
