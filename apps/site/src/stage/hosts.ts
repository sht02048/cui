export const HOSTS = ["light", "dark", "brand"] as const;

export type Host = (typeof HOSTS)[number];

export const toHostAttributes = (host: Host) => ({
  "data-host": host,
  "data-theme": host === "dark" ? "dark" : undefined,
});
