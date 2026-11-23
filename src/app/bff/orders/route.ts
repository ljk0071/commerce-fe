import type { NextRequest } from "next/server";
import { bffError } from "@/lib/api/bff-response";
import { ApiError } from "@/lib/api/errors";
import { listOrders } from "@/lib/api/orders";
import { parseUiPage } from "@/lib/paging";
import { getSessionToken } from "@/lib/session";

export async function GET(request: NextRequest) {
  const token = await getSessionToken();
  try {
    if (!token) throw new ApiError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
    const page = await listOrders(token, parseUiPage(request.nextUrl.searchParams.get("page")));
    return Response.json(page, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return bffError(error);
  }
}
