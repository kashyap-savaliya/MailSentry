/**
 * Run an async mapper over a list with a bounded number of workers.
 *
 * Keeps memory and open-socket usage predictable during batch verification —
 * instead of firing 100 SMTP probes at once, we process `limit` at a time while
 * preserving the input order in the returned array.
 *
 * @param {Array}    items   Items to process.
 * @param {Function} mapper  async (item, index) => result
 * @param {number}   limit   Maximum number of concurrent workers.
 * @returns {Promise<Array>} Results in the same order as `items`.
 */
export async function mapWithConcurrency(items, mapper, limit = 5) {
  const results = new Array(items.length);
  let cursor = 0;

  // Each worker repeatedly grabs the next index until the list is exhausted.
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await mapper(items[index], index);
    }
  }

  const workerCount = Math.max(1, Math.min(limit, items.length));
  await Promise.all(Array.from({ length: workerCount }, worker));

  return results;
}
