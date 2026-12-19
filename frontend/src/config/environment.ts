const raw = import.meta.env;

const readInteger = (name: string, fallback: number, minimum: number, maximum: number): number => {
  const value = raw[name];
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return parsed;
};

const readBasePath = (): string => {
  const value = raw.VITE_APP_BASE_PATH?.trim() || (raw.MODE === "production" ? "/curovox/" : "/");
  if (!value.startsWith("/") || !value.endsWith("/")) {
    throw new Error("VITE_APP_BASE_PATH must start and end with '/'.");
  }
  return value;
};

export const frontendEnvironment = Object.freeze({
  serverAppUrl: raw.VITE_SERVER_APP_URL?.trim() ?? "",
  socketPath: raw.VITE_SOCKET_PATH?.trim() || "/socket.io",
  appBasePath: readBasePath(),
  refreshIntervalMs: readInteger("VITE_REFRESH_INTERVAL_MS", 30000, 5000, 3600000),
  sessionWarningMinutes: readInteger("VITE_SESSION_WARNING_MINUTES", 30, 1, 10080),
});
