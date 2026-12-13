// A fake store whose transaction objects carry an id (1, 2, ...), so a test can show that event
// handlers run in the operation's own transaction. Shared by events.test.ts and events-nested.test.ts.
import { fakeStore } from './fakes.ts';

export function numberedStore() {
  const store = fakeStore();
  let n = 0;
  const inner = store.transaction.bind(store);
  store.transaction = (fn) => inner((tx) => fn(Object.assign(tx, { id: ++n })));
  return store;
}
