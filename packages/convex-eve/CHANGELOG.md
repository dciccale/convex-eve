# convex-eve

## 0.1.0-alpha.5

### Security

- `messages.list` could return messages from other threads when the host forwarded a crafted client cursor. Require `convex-helpers` 0.1.132 or later, which fixes [GHSA-g5c8-w9fp-h5vm](https://github.com/advisories/GHSA-g5c8-w9fp-h5vm). Upgrade if your app accepts pagination cursors from clients.

### Changes

- Accept compatible `convex-helpers` updates instead of pinning one version.
- Require Convex 1.46.0 or later.

## 0.1.0-alpha.4

### Breaking changes

- Require Eve `^1.9.0` instead of exactly 1.0.0-rc.7. Eve 1.9.0 requires `ai` 7.0.172 or newer.

### Changes

- Keep interaction kinds that a later Eve 1.x adds, and drop unknown display and option-style hints instead of rejecting the message.
- Store `parentCallId` on nested tool parts and `initialOptionId` on interaction requests.
- Verify the live HTTP protocol against Eve 1.9.0. Stream version 27, line cursors, and stored projections are unchanged.

### Known issues

- Eve 1.9.0 drops a keyed send or answer when the same `idempotencyKey` repeats before Eve consumes the first request. The delivery settles as `ignored`. Avoid double-submitting answers. See the migration guide.

## 0.1.0-alpha.3

### Breaking changes

- Require Eve 1.0.0-rc.7 and Node.js 24. The optional React entry point requires React 19.
- Replace event-count ingestion with cumulative, complete-line v27 projection checkpoints.
- Replace legacy event and input-response exports with `SessionStreamEvent`, `Answer`, and `Interaction`.
- Keep existing Eve 0.48 generations read-only. New sends require a new thread.

### Changes

- Rebuild native Eve message semantics in the host with `projectEveStream` and `conversationOf`.
- Bind pending messages to native delivery receipts and settle only the matching delivery.
- Persist sanitized messages and checkpoint coordinates without raw events, reasoning, full tool payloads, signed inbox handles, or sign-in credentials.
- Update the coach example for native tool and interaction parts, keyed HTTP sends and answers, and `end()` session retirement.
- Wait for complete control settlement lines before deleting a conversation. This avoids an rc.7 bounded end-reader race.
- Add protocol, storage-isolation, replay, legacy-record, and live HTTP tests. Run the deterministic Eve smoke test in CI.
- Include bounded reconciliation from the previous unreleased changeset.

## 0.1.0-alpha.2

### Patch Changes

- Serialize delivery claims per Eve session generation.
- Add an `unknown` delivery state that blocks unsafe retries after an ambiguous external result.
- Require Eve 0.48 for create-once session support.
