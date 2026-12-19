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

export type VenueCard = { name: string; address: string; confirmed: boolean; maps: string; events: string[] };

export type StoryArt = 'cereus' | 'blossom' | 'twig' | 'branch-left' | 'branch-right';
export type StoryCard = { label: string; heading: string; text: string; art: StoryArt; placeholder: boolean };

// Only full invitations receive this; invite-only responses carry `full: null`.
export type FullContent = {
  days: string[];
  month: string;
  countdownTo: string | null;
  story: StoryCard[];
  guide: { phrases: { gu: string; say: string; means: string }[]; rules: { title: string; text: string }[] };
};

export type VisitSlot = 'Morning' | 'Afternoon' | 'Evening';
export type VisitPlace = { slot: VisitSlot; name: string; area: string; text: string; maps: string };
export type VisitDay = { date: string; label: string; anchors: string[]; places: VisitPlace[] };
// Only guests marked as coming from outside Ahmedabad receive this; everyone else gets `visit: null`.
export type VisitPlan = { days: VisitDay[] };

export type InvitationView = {
  ok: true;
  experience: 'full' | 'invite';
  name: string;
  salutation: string;
  welcome: string;
  note: string | null;
  whenWhere: string;
  events: EventDetail[];
  venues: VenueCard[];
  today: TodayCard | null;
  full: FullContent | null;
  visit: VisitPlan | null;
  sample: boolean;
};

export type ViewResult = InvitationView | { ok: false; reason: 'invalid' | 'none' | 'slow-down' };
