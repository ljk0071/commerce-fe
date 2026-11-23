import type { NextRequest } from "next/server";
import { listProducts } from "@/lib/api/catalog";
import { bffError } from "@/lib/api/bff-response";
import { parseProductQuery } from "@/features/products/query";

export async function GET(request: NextRequest) {
  try {
    return Response.json(await listProducts(parseProductQuery(request.nextUrl.searchParams)));
  } catch (error) {
    return bffError(error);
  }
}
