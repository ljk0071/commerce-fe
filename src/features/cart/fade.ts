/** How long a removed cart line takes to fade out. CartLine.module.css's [data-leaving] transition uses the same. */
export const FADE_MS = 200;

/**
 * Runs a removal while its line fades: the line is marked leaving at once (an optimistic update shows during the
 * action), and the action's result, with the refreshed cart, commits only once both the request and the fade are
 * done, so a fast response never cuts the fade short. A failure ends the optimistic mark and the line comes back.
 */
export async function whileFading<T>(work: Promise<T>): Promise<T> {
  const [result] = await Promise.all([work, new Promise((resolve) => setTimeout(resolve, FADE_MS))]);
  return result;
}
