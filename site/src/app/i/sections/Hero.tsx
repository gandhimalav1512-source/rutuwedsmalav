import type { InvitationView } from '@/lib/types';

// "Dear Mehta family, / We are pleased to invite you to the wedding of" sits directly above the
// names, in a slot of reserved height, so the names do not move when the greeting arrives.
// A greeting longer than a line or two steps down a size so it stays clear of the branch.
export function Address({ view }: { view: InvitationView | null }) {
  return (
    <div className="address">
      {view && (
        <>
          <p className={view.salutation.length > 40 ? 'salutation is-long' : 'salutation'} data-testid="salutation">{view.salutation}</p>
          <p className="welcome" data-testid="welcome">{view.welcome}</p>
        </>
      )}
    </div>
  );
}

export function OpenOn({ view, onOpen }: { view: InvitationView; onOpen: () => void }) {
  return (
    <>
      {view.note && <p className="note">{view.note}</p>}
      <button type="button" className="open-on" onClick={onOpen}>
        Open the invitation
        <svg className="open-on-mark" width="14" height="20" viewBox="0 0 14 20" aria-hidden="true">
          <path d="M7 1v17M1 12l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </>
  );
}
