"use client";

import { type ReactNode, useState } from "react";

/**
 * The marked area around a file input (D-057). A dropped file is handed to the input itself, so
 * what is sent is the same as when it is chosen; without script the input works as it always did.
 */
export function FileDrop({ children }: { children: ReactNode }) {
  const [over, setOver] = useState(false);

  return (
    <div
      data-drop=""
      data-over={over ? "" : undefined}
      className="drop"
      onDragOver={(event) => {
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const input = event.currentTarget.querySelector<HTMLInputElement>("input[type=file]");
        const file = event.dataTransfer.files[0];
        if (!input || !file) return;
        const chosen = new DataTransfer();
        chosen.items.add(file);
        input.files = chosen.files;
      }}
    >
      <p className="text-center text-sm font-semibold">Drop a file here, or choose one</p>
      {children}
    </div>
  );
}
