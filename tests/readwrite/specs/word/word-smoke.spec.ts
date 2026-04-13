import { test } from "@playwright/test";
import { bootstrapReadWriteAndSignIn } from "../../flows/bootstrap-signin.flow";
import { cleanupAfterSmoke } from "../../flows/post-smoke-cleanup.flow";
import { clickToolbarAction, verifyReadAloudStarted, waitForToolbarReady } from "../../controls/toolbar.control";
import { focusWordForPlayback, openWordAndPrepareText, selectTextInWord, waitForSpeechCompletion } from "../../controls/word-host.control";

test.setTimeout(180000);

test("Word smoke: Select text and verify Read Aloud starts", async () => {
  const skipLogout = process.env.RW_SKIP_LOGOUT === "1";

  try {
    await bootstrapReadWriteAndSignIn();
    await waitForToolbarReady();
    await openWordAndPrepareText();
    await selectTextInWord();
    await focusWordForPlayback();
    await clickToolbarAction("Play");
    await verifyReadAloudStarted();
    await waitForSpeechCompletion();
  } finally {
    if (!skipLogout) {
      await cleanupAfterSmoke("word");
    }
  }
});
