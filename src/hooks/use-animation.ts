import { useCallback, useEffect, useRef, useState } from "react";

import { GAME_ANSWER_LENGTH } from "../lib/puzzle";

const SHAKE_DURATION_MS = 400;
const ERROR_FEEDBACK_DURATION_MS = 1200;

/** How long (ms) each tile takes to power on during the reveal animation.
 *  Must match the `reveal` keyframe duration in game/tile.module.css. */
export const TILE_REVEAL_STEP_MS = 420;

export function useAnimation() {
  const [revealingGuessIndex, setRevealingGuessIndex] = useState<number | null>(null);
  const [revealedTileCount, setRevealedTileCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [shakeToken, setShakeToken] = useState(0);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, []);

  const animateError = useCallback((message: string, shake: boolean, code?: string) => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    setErrorMessage(message);
    setErrorCode(code ?? null);
    setHasError(true);
    setIsShaking(shake);
    if (shake) setShakeToken((token) => token + 1);
    shakeTimerRef.current = setTimeout(() => {
      setIsShaking(false);
    }, SHAKE_DURATION_MS);
    errorTimerRef.current = setTimeout(() => {
      setHasError(false);
      setErrorMessage(null);
      setErrorCode(null);
    }, ERROR_FEEDBACK_DURATION_MS);
  }, []);

  const clearError = useCallback(() => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    setErrorMessage(null);
    setErrorCode(null);
    setIsShaking(false);
    setHasError(false);
  }, []);

  const startReveal = useCallback((guessIndex: number) => {
    setRevealingGuessIndex(guessIndex);
    setRevealedTileCount(0);
  }, []);

  const resetAnimation = useCallback(() => {
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    setErrorMessage(null);
    setErrorCode(null);
    setIsShaking(false);
    setHasError(false);
    setRevealingGuessIndex(null);
    setRevealedTileCount(0);
  }, []);

  useEffect(() => {
    if (revealingGuessIndex === null) return;

    revealTimerRef.current = setTimeout(() => {
      if (revealedTileCount >= GAME_ANSWER_LENGTH) {
        setRevealingGuessIndex(null);
        setRevealedTileCount(0);
      } else {
        setRevealedTileCount((count) => count + 1);
      }
    }, TILE_REVEAL_STEP_MS);

    return () => {
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, [revealedTileCount, revealingGuessIndex]);

  return {
    revealingGuessIndex,
    revealedTileCount,
    errorMessage,
    errorCode,
    isShaking,
    hasError,
    shakeToken,
    animateError,
    clearError,
    startReveal,
    resetAnimation,
  };
}
