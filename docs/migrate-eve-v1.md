# Migrate to Eve 1

The v1 bridge changes the component protocol and public exports. It requires
Eve 1.9.0 or a later 1.x release, Node.js 24 or newer, and React 19 for the
React entry point.

## Upgrade from Eve 1.0.0-rc.7

`convex-eve` 0.1.0-alpha.4 moves from Eve 1.0.0-rc.7 to Eve 1.9.0. The stream
format, cursor, and stored projections are unchanged, so existing v1 threads
keep working.

1. Upgrade Eve to `1.9.0` and `ai` to `7.0.189` or newer on the agent and the
   Convex host. The peer range is now `^1.9.0`.
2. Add `just-bash` to the agent's dev dependencies. Eve 1.9.0 prepares the
   default just-bash sandbox when `eve dev` loads the agent.
3. Upgrade a Postgres Workflow world to `@workflow/world-postgres` 5.1.1 or
   newer and run its `bootstrap` command. Eve 1.0 requires atomic start hooks.
4. Deploy the agent, then the host.

Interaction kinds, display hints, and option styles that a later Eve 1.x adds
no longer fail projection. Unknown kinds are kept and unknown hints are
dropped. Tool parts keep `parentCallId`, and requests keep `initialOptionId`.

### Known issue: repeated keys before consumption

In Eve 1.9.0, a keyed send or answer can be lost when the same
`idempotencyKey` arrives again before Eve consumes the first request. Eve
returns the original receipt to both callers, then settles that delivery as
`ignored` with the reason `duplicate idempotency key`. The input never runs.
A repeat after the delivery settles is safe and returns the original receipt.

The bridge sends each message once per claim and blocks ambiguous sends, so
messages are not affected. Answers use a key derived from their content, so a
double-submitted answer can be dropped and leave the session waiting for
input. Until Eve fixes this, disable the answer control after the first submit,
and do not retry an answer whose receipt has not settled.

## Upgrade from Eve 0.48

## Upgrade the deployment

1. Finish existing 0.48 work on its original Eve deployment. Keep that deployment available until its sessions finish.
2. Upgrade Eve on the agent and Convex host to `1.9.0`. Install `convex-eve@next`.
3. Deploy the new agent before the new host. Do not run the old dispatch code against the new component protocol.
4. Set `EVE_AGENT_URL` to the new agent domain. Verify that the domain resolves to the Eve 1 deployment.
5. Regenerate Convex bindings and deploy the updated host functions.
6. Start new threads for v1 messages. Existing generations remain readable, but cannot accept v1 sends or projections.
7. Test a message, an approval answer, reconnect recovery, and thread deletion.

The bridge does not convert pre-0.69 events or old reducer snapshots. Old
approval controls are read-only. To retire or delete a bound legacy thread,
use its original deployment and bridge version before upgrading.

## Replace event ingestion

`runtime.ingestProjection` replaces `runtime.ingestEvent`. Use `projectEveStream`
in a host action. It must read the session from line zero, because Eve's
`SessionView` is opaque and is not a database checkpoint format.

```ts
import { projectEveStream } from "convex-eve";

const stream = session.stream({ startIndex: 0, follow: false });
for await (const checkpoint of projectEveStream(stream, savedNextStreamIndex)) {
	await ctx.runMutation(components.eve.runtime.ingestProjection, {
		...actor,
		threadId,
		eveSessionId: session.id,
		checkpoint: JSON.parse(JSON.stringify(checkpoint)),
	});
}
```

The helper uses Eve's canonical `conversationOf` projection. It emits one
cumulative snapshot per complete source line. Multiple facts in one line
commit together. The snapshot preserves `meta.next` coverage when a reader
skips source lines. A partial line cannot advance the saved cursor.

The component validates the actor and session binding independently. It strips
reasoning, full tool payloads, structured results, and sign-in credentials from
messages before storage. It commits messages, status, and cursor together.
A stale snapshot cannot replace newer state.

The coordinate ledger records the final `(eveSessionId, line, index)` of each
checkpoint. `nextStreamIndex` counts lines, not events. No event IDs determine
order. No raw event log, opaque view, or signed inbox handle is stored.

The current host replays full history on each action. This costs more as a
session grows. Retention and projection compaction remain future work.

## Bind native receipts

Pass the native `eveDeliveryId` to `runtime.markStreaming` before reading the
session. A message completes only when its own delivery settles. An unrelated
control or earlier delivery cannot release the pending send.

The example uses keyed HTTP sends and answers. Eve accepts
`idempotencyKey` on HTTP but does not expose it in client send options. Its
recent-key window is limited to 1,024 entries. An ambiguous send remains
blocked until receipt evidence resolves it. Durable recovery for lost answer
receipts remains future work.

## Update API names

| Earlier API | v1 API |
| --- | --- |
| `MessageStreamEvent` | `SessionStreamEvent` |
| `InputResponse`, `requestId` | `Answer`, `interactionId` |
| `EveMessageData`, `defaultMessageReducer` | Host `conversationOf` and `projectEveStream` |
| `dynamic-tool` part | Native `tool` part |
| Input and authorization metadata | Native `interaction` part or `tool.interaction` |
| Client `host` option | `baseUrl` |
| `reset()` | `end()`, then observe its complete settlement line |

The host retains authentication and credentials. The component remains
independent from `@convex-dev/agent`.

The example follows the live session stream for control settlements. In rc.7,
`end().result()` could finish its bounded read before the end command settled.
The host keeps the thread until it observes the matching complete line.
