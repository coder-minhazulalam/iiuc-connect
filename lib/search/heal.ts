const EVERY_MS = 10 * 60_000;
let lastRun = 0;

/** For tests. */
export function resetHealThrottle() {
  lastRun = 0;
}

/**
 * Asks the `embed` Edge Function to embed a few profiles whose search text changed or that
 * were just verified (D-045). Runs at most once every ten minutes per server instance and
 * never throws. It takes the member's access token as a plain value because it runs inside
 * `after()`, where request cookies cannot be read.
 */
export async function healStaleEmbeddings(config: {
  url: string;
  key: string;
  token: string | null;
}): Promise<void> {
  if (!config.token) return;
  if (Date.now() - lastRun < EVERY_MS) return;
  lastRun = Date.now();
  try {
    await fetch(`${config.url}/functions/v1/embed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.token}`,
        apikey: config.key,
      },
      body: JSON.stringify({ mode: "stale" }),
    });
  } catch (error) {
    console.error("embedding heal failed:", error instanceof Error ? error.message : "unknown");
  }
}
