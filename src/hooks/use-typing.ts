import { useCallback, useRef, useState } from "react";
import { normalizeGuess, GAME_ANSWER_LENGTH } from "../lib/puzzle";

/** `holding` is while a guess is being checked: keys are kept for the next row. */
export function useTyping(disabled: boolean, holding = false) {
  const [currentGuess, setCurrentGuess] = useState("");
  const typedAhead = useRef("");

  const addLetter = useCallback(
    (value: string) => {
      if (disabled) return;
      const letter = normalizeGuess(value).charAt(0);
      if (!letter) return;
      if (holding) {
        typedAhead.current = (typedAhead.current + letter).slice(0, GAME_ANSWER_LENGTH);
        return;
      }
      setCurrentGuess((prev) => (prev.length >= GAME_ANSWER_LENGTH ? prev : prev + letter));
    },
    [disabled, holding],
  );

  const removeLetter = useCallback(() => {
    if (disabled) return;
    if (holding) {
      typedAhead.current = typedAhead.current.slice(0, -1);
      return;
    }
    setCurrentGuess((prev) => prev.slice(0, -1));
  }, [disabled, holding]);

  /** Clears the checked row, starting the next with anything typed meanwhile. */
  const nextRow = useCallback((accepted: boolean) => {
    if (accepted) setCurrentGuess(typedAhead.current);
    typedAhead.current = "";
  }, []);

  return { currentGuess, setCurrentGuess, addLetter, removeLetter, nextRow };
}
