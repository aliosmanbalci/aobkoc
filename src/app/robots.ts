import type { MetadataRoute } from "next";

// Davetle çalışan özel bir platform: arama motorları hiçbir sayfayı dizine eklemesin.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
