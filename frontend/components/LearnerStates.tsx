'use client';

import VenusLoading from './VenusLoading';

export function LearnerLoading({label = 'Loading…'}: {label?: string}) {
  return <VenusLoading label={label} />;
}

export function LearnerError({message, retry}: {message: string; retry?: () => void}) {
  return <div className="empty" role="alert"><strong>Unable to load this right now.</strong><p>{message}</p>{retry && <button className="btn btn-soft" onClick={retry}>Try again</button>}</div>;
}

export function LearnerEmpty({children}: {children: React.ReactNode}) {
  return <div className="empty">{children}</div>;
}
