import { RateLimitError } from "@/lib/api/errors";
import { checkRateLimit } from "@/lib/auth/rate-limit";

export function enforceAiRateLimit(userId: string): void {
  const result = checkRateLimit(`ai:${userId}`, 8, 10 * 60 * 1000);
  if (!result.allowed) {
    throw new RateLimitError("AI request limit reached. Please try again later.", result.retryAfterSeconds);
  }
}
