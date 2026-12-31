import { useCallback, useEffect, useRef, useState } from "react";

const SHAKE_DURATION_MS = 250;
const ERROR_FEEDBACK_DURATION_MS = 1200;

/** How long a row takes to flip: the last tile's 4 × 120ms stagger plus its 320ms.
 *  Must match `.reveal` in game/tile.module.css. */
export const ROW_REVEAL_MS = 800;

export function useAnimation() {
  const [revealingGuessIndex, setRevealingGuessIndex] = useState<number | null>(null);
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
  }, []);

  // The flip itself is CSS; this only says when the row has landed.
  useEffect(() => {
    if (revealingGuessIndex === null) return;
    revealTimerRef.current = setTimeout(() => setRevealingGuessIndex(null), ROW_REVEAL_MS);
    return () => {
      if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
    };
  }, [revealingGuessIndex]);

  return {
    revealingGuessIndex,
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
