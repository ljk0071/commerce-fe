/**
 * Whether the shop is between two pages: a link was followed and the next page has not arrived yet. Links
 * report it through LinkPending; a GET form (the search) reports it from its submit until the URL changes.
 * The dimmed page (NavigationProgress) and the page skeleton (RouteSkeleton) read it from here.
 */
type Listener = () => void;

const listeners = new Set<Listener>();
let links = 0;
/** Where the last link followed is going, as a path and query, for the page skeleton. */
let target: string | null = null;
/** A form's navigation, which has no pending state of its own: cleared by the next URL, or given up on. */
let form = false;
let formTimer: ReturnType<typeof setTimeout> | undefined;
/** Long enough for any real response; a submit that changes nothing (the same search again) must not hang. */
const FORM_GIVE_UP_MS = 10_000;

const emit = () => {
  for (const listener of listeners) listener();
};

export function subscribeNavigation(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const isNavigating = () => links > 0 || form;
export const navigationTarget = () => target;

/** A link's navigation to `to` (a path and query) started. Call the function it returns when it ends. */
export function linkNavigationStarted(to: string | null) {
  links += 1;
  target = to;
  emit();
  let ended = false;
  return () => {
    if (ended) return;
    ended = true;
    links -= 1;
    if (links === 0) target = null;
    emit();
  };
}

/** A form navigation started; it ends with formNavigationEnded() on the next URL. */
export function formNavigationStarted() {
  form = true;
  clearTimeout(formTimer);
  formTimer = setTimeout(formNavigationEnded, FORM_GIVE_UP_MS);
  emit();
}

export function formNavigationEnded() {
  clearTimeout(formTimer);
  if (!form) return;
  form = false;
  emit();
}
