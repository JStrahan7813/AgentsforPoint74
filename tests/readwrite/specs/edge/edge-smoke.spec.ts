import { test } from "@playwright/test";
import { bootstrapReadWriteAndSignIn } from "../../flows/bootstrap-signin.flow";
import { cleanupAfterSmoke } from "../../flows/post-smoke-cleanup.flow";
import { clickToolbarAction, waitForToolbarReady } from "../../controls/toolbar.control";
import { openEdgeAndPrepareText, selectTextInEdge, verifyEdgeOutcome } from "../../controls/edge-host.control";

test.setTimeout(180000);

test("Edge smoke: Settings action opens from toolbar", async () => {
  try {
    await bootstrapReadWriteAndSignIn();
    await waitForToolbarReady();
    await openEdgeAndPrepareText();
    await selectTextInEdge();
    await clickToolbarAction("Settings");
    await verifyEdgeOutcome("Settings");
  } finally {
    await cleanupAfterSmoke("edge");
  }
});
