import { test } from "@playwright/test";
import { bootstrapReadWriteAndSignIn } from "../../flows/bootstrap-signin.flow";
import { cleanupAfterSmoke } from "../../flows/post-smoke-cleanup.flow";
import { clickToolbarAction, verifyReadAloudStarted, waitForToolbarReady } from "../../controls/toolbar.control";
import {
  focusChromeForPlayback,
  openChromeAndPrepareText,
  selectTextInChrome,
  waitForChromeSpeechCompletion,
} from "../../controls/chrome-host.control";

test.setTimeout(180000);

test("Chrome smoke: Select page text and verify Play starts reading", async () => {
  try {
    await bootstrapReadWriteAndSignIn();
    await waitForToolbarReady();
    await openChromeAndPrepareText();
    await selectTextInChrome();
    await focusChromeForPlayback();
    await clickToolbarAction("Play");
    await verifyReadAloudStarted();
    await waitForChromeSpeechCompletion(); 
  } finally {
    await cleanupAfterSmoke("chrome");
  }
});
