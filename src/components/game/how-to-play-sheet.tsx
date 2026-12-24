import { CircleHelp } from "lucide-react";

import { Button, Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "../primitives";
import styles from "./how-to-play-sheet.module.css";

interface HowToPlaySheetProps {
  isScramble?: boolean;
  /** Renders a labelled row for a menu instead of the icon button. */
  rowClassName?: string;
}

export function HowToPlaySheet({ isScramble = false, rowClassName }: HowToPlaySheetProps) {
  return (
    <Sheet>
      {rowClassName ? (
        <SheetTrigger className={rowClassName} data-testid="how-to-play-row">
          <CircleHelp aria-hidden="true" size={20} />
          How to play
        </SheetTrigger>
      ) : (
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
      )}
      <SheetContent data-testid="how-to-play-sheet">
        <SheetHeader>
          <SheetTitle>How to play</SheetTitle>
        </SheetHeader>
        {isScramble ? (
          <>
            <p className={styles.body}>
              Unscramble four words. Pick a row, then tap the letters below, or type on a keyboard.
              Tap a placed letter to take it back. The circled letters, rearranged, spell the answer
              to the clue.
            </p>
            <p className={styles.body}>
              There are 20 shared puzzles each day, usually drawn from BBC News and drafted by AI.
              Skip any you like. This device saves your progress.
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
