import { test } from "@playwright/test";
import { bootstrapReadWriteAndSignIn } from "../../flows/bootstrap-signin.flow";
import { cleanupAfterSmoke } from "../../flows/post-smoke-cleanup.flow";
import {
  clickDictionaryIcon,
  clickPredictionIcon,
  clickPredictionListItemByAutomationId,
  clickCheckItFixItButtonAndReturnToWord,
  closePredictionMenu,
  closeDictionaryScreen,
  clickToolbarAction,
  verifyDictionaryScreenAppears,
  verifyCheckItScreenAppears,
  verifyPredictionMenuAppears,
  verifyReadAloudStarted,
  waitForToolbarReady,
} from "../../controls/toolbar.control";
import {
  appendSentenceAndVerifyInWord,
  focusWordOnBlankLineAndType,
  focusWordForPlayback,
  openWordAndPrepareText,
  selectSingleWordInWord,
  selectTextInWord,
  verifyPredictionInsertedForSeed,
  waitForSpeechCompletion,
} from "../../controls/word-host.control";

test.setTimeout(300000);

test("Word end to end: play/read, add word, run Check It, and logout", async () => {
  const checkItSentence = "The huppy puppy";
  const checkItTargetWord = "huppy";
  const predictionSeed = "Th";
  const checkItAnalysisWaitMs = Number(process.env.RW_CHECKIT_ANALYSIS_WAIT_MS || "7000");
  const dictionaryToPredictionWaitMs = Number(process.env.RW_DICTIONARY_TO_PREDICTION_WAIT_MS || "3500");
  const predictionMenuUpdateWaitMs = Number(process.env.RW_PREDICTION_MENU_UPDATE_WAIT_MS || "1200");
  const predictionApplyWaitMs = Number(process.env.RW_PREDICTION_APPLY_WAIT_MS || "1000");

  try {
    await bootstrapReadWriteAndSignIn();
    await waitForToolbarReady();

    // Word smoke logic: open, select/highlight text, and verify playback starts.
    await openWordAndPrepareText();
    await selectTextInWord();
    await focusWordForPlayback();
    await clickToolbarAction("Play");
    await verifyReadAloudStarted();
    await waitForSpeechCompletion();

    // End-to-end extension: append and verify the Check It sentence in the document.
    await appendSentenceAndVerifyInWord(checkItSentence, checkItTargetWord);

    // Check It logic: select one word, run Check It, and verify panel appears.
    await selectSingleWordInWord(checkItTargetWord);
    await clickToolbarAction("Check It");
    await new Promise((resolve) => setTimeout(resolve, checkItAnalysisWaitMs));
    await verifyCheckItScreenAppears();
    await clickCheckItFixItButtonAndReturnToWord();

    // Keep the same Word document on screen, highlight any word, open Dictionary, then close it.
    await selectSingleWordInWord("puppy");
    await clickDictionaryIcon();
    await verifyDictionaryScreenAppears();
    await closeDictionaryScreen();
    await new Promise((resolve) => setTimeout(resolve, dictionaryToPredictionWaitMs));

    // Keep same Word document on screen, open Prediction, type in a blank line, pick ListItem_3, and verify insertion.
    try {
      await clickPredictionIcon();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await clickPredictionIcon();
    }
    await focusWordOnBlankLineAndType(predictionSeed);
    await new Promise((resolve) => setTimeout(resolve, predictionMenuUpdateWaitMs));
    await verifyPredictionMenuAppears();
    await clickPredictionListItemByAutomationId("ListItem_3");
    await new Promise((resolve) => setTimeout(resolve, predictionApplyWaitMs));
    await verifyPredictionInsertedForSeed(predictionSeed);
    await closePredictionMenu();
  } finally {
    await cleanupAfterSmoke("word");
  }
});
