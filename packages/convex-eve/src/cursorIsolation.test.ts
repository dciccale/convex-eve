/// <reference types="vite/client" />

import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { api } from "./component/_generated/api.js";
import schema from "./component/schema.js";

const modules = import.meta.glob("./component/**/*.ts");

// Cursors are client-controlled index keys. See GHSA-g5c8-w9fp-h5vm.
test.each([
  { cursor: "[]" },
  { cursor: '["zzzz"]' },
  { cursor: '["zzzz",0]' },
  { cursor: '["0"]' },
  { cursor: null, endCursor: "[]" },
  { cursor: null, endCursor: '["0",0]' },
  { cursor: null, endCursor: '["zzzz"]' },
])("messages never leave their thread for %j", async (cursors) => {
  const t = convexTest(schema, modules);
  const createThread = async (name: string) => {
    const actor = { scopeId: `workspace-${name}`, subjectId: `user-${name}` };
    const threadId = await t.mutation(api.threads.create, {
      ...actor,
      agentId: "coach",
    });
    await t.mutation(api.messages.createPending, {
      ...actor,
      agentId: "coach",
      clientMessageId: `message-${name}`,
      message: `Private to ${name}`,
      threadId,
    });
    return { ...actor, threadId };
  };
  await createThread("a");
  const own = await createThread("b");
  await createThread("c");

  const result = await t.query(api.messages.list, {
    ...own,
    paginationOpts: { numItems: 50, ...cursors },
  });
  expect(
    result.page.filter((message) => message.threadId !== own.threadId),
  ).toEqual([]);
});
