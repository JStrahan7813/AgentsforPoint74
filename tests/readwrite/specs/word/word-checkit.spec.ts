import { test } from "@playwright/test";
import { bootstrapReadWriteAndSignIn } from "../../flows/bootstrap-signin.flow";
import { cleanupAfterSmoke } from "../../flows/post-smoke-cleanup.flow";
import {
  clickToolbarAction,
  closeCheckItScreen,
  verifyCheckItScreenAppears,
  waitForCheckItToFinish,
  waitForToolbarReady,
} from "../../controls/toolbar.control";
import { openWordAndPrepareText, selectSingleWordInWord } from "../../controls/word-host.control";

test.setTimeout(180000);

test("Word check it: Highlight one word and verify Check It screen appears", async () => {
  try {
    await bootstrapReadWriteAndSignIn();
    await waitForToolbarReady();
    await openWordAndPrepareText();
    await selectSingleWordInWord("validation");
    await clickToolbarAction("Check It");
    await verifyCheckItScreenAppears();
    try {
      await waitForCheckItToFinish();
    } finally {
      await closeCheckItScreen();
    }
  } finally {
    await cleanupAfterSmoke("word");
  }
});
