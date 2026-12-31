import { parseRequest } from './discovery.mjs?v=7';

// Manual filters survive temporary phrases. New input wins over an older URL.
export function createSearchState() {
  const manual = { state: '', status: '' };
  let edited = false;
  return {
    get edited() { return edited; },
    edit() { edited = true; },
    select(key, value) { manual[key] = value; edited = true; },
    reset() { manual.state = manual.status = ''; edited = true; },
    restore(params, states, statuses) {
      manual.state = states.includes(params.get('state')) ? params.get('state') : '';
      manual.status = statuses.includes(params.get('status')) ? params.get('status') : '';
      edited = false;
    },
    correct(text, replacement, states, statuses) {
      const { state, status } = parseRequest(text, states, statuses);
      edited = true;
      return [status, replacement, state && 'in ' + state].filter(Boolean).join(' ');
    },
    derive(text, states, statuses) {
      const parsed = parseRequest(text, states, statuses);
      return {
        query: parsed.query,
        state: parsed.state || manual.state,
        status: parsed.status || manual.status
      };
    }
  };
}
