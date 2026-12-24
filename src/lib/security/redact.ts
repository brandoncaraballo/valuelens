export function redactSerials(text: string): string {
  return text.replace(
    /\b[A-Z0-9]{8,}\b/gi,
    (match) => `${match.slice(0, 2)}${"*".repeat(6)}${match.slice(-2)}`,
  );
}

export function safeLog(event: string, payload: Record<string, unknown>): void {
  const redacted = JSON.parse(redactSerials(JSON.stringify(payload))) as Record<
    string,
    unknown
  >;
  console.info(event, redacted);
}

export function publicError(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (error instanceof Error && process.env.NODE_ENV === "development")
    return redactSerials(error.message);
  return fallback;
}
