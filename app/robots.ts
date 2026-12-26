import type { MetadataRoute } from "next";
import { merchantOrigin } from "@/lib/merchant-guide";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/agents", "/agents.md", "/llms.txt", "/privacy"],
      disallow: [
        "/dashboard", "/share/", "/app/", "/dev/", "/payment-canary",
        "/change-password", "/forgot-password", "/reset-password",
        "/login?", "/signup?",
      ],
    },
    sitemap: `${merchantOrigin}/sitemap.xml`,
  };
}
