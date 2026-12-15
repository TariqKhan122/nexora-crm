import { NextRequest } from "next/server";

export function extractQueryParams(
  request: NextRequest
): Record<string, string> {
  const result: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    result[key] = value;
  });
  return result;
}
