import type { MetadataRoute } from "next";
import { guideUrl, merchantOrigin, reviewed } from "@/lib/merchant-guide";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: guideUrl, lastModified: reviewed },
    { url: `${merchantOrigin}/privacy` },
  ];
}
