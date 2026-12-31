/** Loads one thing per key together rather than one after another (a
 *  trip's cities: the wait is the slowest city, not the sum of them), at
 *  most `limit` at once. Results come back in the keys' order. It fails as
 *  a loop of awaits did: with the error of the first key, in that order,
 *  whose load failed (a later failure that comes back sooner waits for the
 *  keys before it). After a failure no new load starts;
 *  those already started are let finish (they are reads) and their answers
 *  dropped. */
export async function loadTogether<K, V>(keys: readonly K[], load: (key: K) => Promise<V>, limit = 6): Promise<V[]> {
  const slots = keys.map(() => {
    let resolve!: (v: V) => void;
    let reject!: (e: unknown) => void;
    const answer = new Promise<V>((res, rej) => { resolve = res; reject = rej; });
    // Read in order below; one never reached isn't an unhandled rejection.
    answer.catch(() => {});
    return { answer, resolve, reject };
  });
  let next = 0;
  // Once a load fails, no new one starts. Keys are started in order, so
  // every key before the failed one has started and the answer is still the
  // first failure in order; the keys never started are never read.
  let failed = false;
  const worker = async () => {
    while (!failed && next < keys.length) {
      const i = next++;
      try {
        slots[i].resolve(await load(keys[i]));
      } catch (e) {
        failed = true;
        slots[i].reject(e);
      }
    }
  };
  for (let w = 0; w < Math.min(Math.max(1, limit), keys.length); w++) void worker();
  const out: V[] = [];
  for (const s of slots) out.push(await s.answer);
  return out;
}
