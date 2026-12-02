import { Fragment, type CSSProperties } from "react";

/**
 * Text that rises word by word from behind a mask when it appears (D-050). Plain CSS, so it works
 * in server components; the words and the spaces between them are real text.
 */
export function RisingWords({ text }: { text: string }) {
  return (
    <span className="rise-words">
      {text.split(" ").map((word, i) => (
        <Fragment key={`${word}-${i}`}>
          {i > 0 ? " " : null}
          <span className="w">
            <span style={{ "--i": Math.min(i, 8) } as CSSProperties}>{word}</span>
          </span>
        </Fragment>
      ))}
    </span>
  );
}
