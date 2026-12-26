import { FEATURE_FLAGS } from "@/lib/config";
import { guideMarkdown, guideUrl, merchantSections } from "@/lib/merchant-guide";

export const dynamic = "force-static";

export function GET() {
  return new Response(guideMarkdown(merchantSections(FEATURE_FLAGS.RECOVERY_V2)), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Link: `<${guideUrl}>; rel="canonical"`,
    },
  });
}
