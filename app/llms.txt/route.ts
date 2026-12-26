import { merchantIndex } from "@/lib/merchant-guide";

export const dynamic = "force-static";

export function GET() {
  return new Response(merchantIndex, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
