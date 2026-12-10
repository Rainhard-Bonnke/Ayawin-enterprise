# Frontend query data layer

`src/lib/queryHooks.ts` provides the shared TanStack Query wrappers used by feature pages:

- `useList` loads collection/workspace data and forwards the query `AbortSignal` to its query function.
- `useDocument` handles a single record and supports `enabled: false` while its identifier or prerequisite is unavailable.
- `useAction` runs a mutation, invalidates each declared query key only after a successful mutation, then invokes the optional caller `onSuccess` handler.

Use URL search state for shareable list filters and pagination. Pass related query keys to mutation hooks so successful writes refresh affected screens. Keep failures in mutation state and leave cached server data intact when a write is rejected.

## Verification

`src/lib/queryHooks.test.tsx` covers successful list invalidation after writes, a disabled document query becoming enabled, and a rejected write leaving cached list data untouched.
