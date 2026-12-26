import { forwardRef, type CSSProperties, type PointerEvent } from "react";

import styles from "./scramble-board.module.css";

/** Keeps a mouse click from moving focus off the row you picked. */
const keepFocus = (event: PointerEvent) => event.preventDefault();

interface SlotsProps {
  value: string;
  length: number;
  marked?: readonly number[];
  /** Solved: the letters stay put. */
  locked?: boolean;
  onRemove: (at: number) => void;
}

/** Answer slots; a filled one hands its letter back when tapped. */
export const Slots = forwardRef<HTMLDivElement, SlotsProps>(function Slots(
  { value, length, marked = [], locked = false, onRemove },
  ref,
) {
  return (
    <div className={styles.slots} ref={ref} aria-hidden={locked || undefined}>
      {Array.from({ length }, (_, i) => (
        <button
          type="button"
          className={styles.slot}
          data-marked={marked.includes(i + 1)}
          data-filled={i < value.length}
          disabled={locked || i >= value.length}
          tabIndex={-1}
          aria-label={value[i] ? `Remove ${value[i]}` : "Empty slot"}
          onPointerDown={keepFocus}
          onClick={(event) => {
            event.stopPropagation();
            onRemove(i);
          }}
          key={i}
        >
          {value[i] && (
            <span className={styles.letter} style={{ "--i": i } as CSSProperties}>
              {value[i]}
            </span>
          )}
        </button>
      ))}
    </div>
  );
});

interface RackProps {
  tiles: string;
  used: boolean[];
  order: number[];
  onPick: (letter: string, from: HTMLElement) => void;
}

export function Rack({ tiles, used, order, onPick }: RackProps) {
  return (
    <div className={styles.rack}>
      {order.map((tile) => (
        <button
          type="button"
          className={styles.tile}
          data-used={used[tile]}
          disabled={used[tile]}
          aria-label={`Place ${tiles[tile]}`}
          onPointerDown={keepFocus}
          onClick={(event) => {
            event.stopPropagation();
            onPick(tiles[tile], event.currentTarget);
          }}
          key={tile}
        >
          <span className={styles.legend}>{tiles[tile]}</span>
        </button>
      ))}
    </div>
  );
}
