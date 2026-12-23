import { CircleHelp } from "lucide-react";

import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "../primitives";
import styles from "./how-to-play-sheet.module.css";

export function HowToPlaySheet({ isScramble = false }: { isScramble?: boolean }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="How to play"
          data-testid="how-to-play-trigger"
          title="How to play"
        >
          <CircleHelp aria-hidden="true" size={18} strokeWidth={2.25} />
        </Button>
      </SheetTrigger>
      <SheetContent data-testid="how-to-play-sheet">
        <SheetHeader>
          <SheetTitle>How to play</SheetTitle>
        </SheetHeader>
        {isScramble ? (
          <>
            <p className={styles.body}>
              Unscramble four words by tapping tiles or typing. Tap a placed letter to take it back.
              The circled letters, rearranged, spell the answer to the clue.
            </p>
            <p className={styles.body}>
              There&apos;s one shared scramble each day, usually drawn from the news and drafted by
              AI. This device saves your progress.
            </p>
          </>
        ) : (
          <>
            <p className={styles.body}>
              Guess the five-letter answer from today&apos;s news story in six tries. Each guess
              shows which letters match and where they belong. Your final clue appears before your
              last guess.
            </p>
            <p className={styles.body}>
              There&apos;s one shared puzzle per topic each day. You can play without an account;
              this device saves your progress. Newsboy uses AI to draft puzzles from current stories
              and runs automated checks before publication.
            </p>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
