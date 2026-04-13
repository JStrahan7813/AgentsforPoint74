import { test } from "@playwright/test";
import { bootstrapReadWriteAndSignIn } from "../../flows/bootstrap-signin.flow";
import { cleanupAfterSmoke } from "../../flows/post-smoke-cleanup.flow";
import {
  applyToolbarHighlightColor,
  waitForToolbarReady,
} from "../../controls/toolbar.control";
import {
  openWordAndPrepareHighlightExerciseText,
  selectTwoWordsInWord,
  verifySelectedTextIsYellowHighlighted,
} from "../../controls/word-host.control";

test.setTimeout(240000);

test("Word highlights: Select two words and apply yellow highlighter", async () => {
  try {
    await bootstrapReadWriteAndSignIn();
    await waitForToolbarReady();
    await openWordAndPrepareHighlightExerciseText();

    await selectTwoWordsInWord("golden sunrise");
    await new Promise((resolve) => setTimeout(resolve, 900));
    await applyToolbarHighlightColor("Yellow");

    try {
      await verifySelectedTextIsYellowHighlighted();
    } catch {
      // Retry once because desktop UI focus can occasionally drop selection state.
      await selectTwoWordsInWord("golden sunrise");
      await new Promise((resolve) => setTimeout(resolve, 700));
      await applyToolbarHighlightColor("Yellow");
      await verifySelectedTextIsYellowHighlighted();
    }
  } finally {
    await cleanupAfterSmoke("word");
  }
});
