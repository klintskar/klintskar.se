import type { MetadataRoute } from "next";

// Search engines may list the public pages. Programs that collect text and contact details are asked to stay away.
// This is only a request: the contact details are protected by HiddenContact.
const COLLECTORS = [
  "GPTBot", "ClaudeBot", "anthropic-ai", "CCBot",
  "Google-Extended", "Applebot-Extended", "Bytespider", "Amazonbot", "FacebookBot",
  "meta-externalagent", "meta-externalfetcher", "cohere-ai", "Diffbot", "Omgilibot", "ImagesiftBot", "YouBot", "Timpibot",
  "AhrefsBot", "SemrushBot", "MJ12bot", "DotBot", "BLEXBot", "DataForSeoBot", "PetalBot", "Scrapy", "EmailCollector",
  "EmailSiphon", "EmailWolf", "ExtractorPro", "HTTrack",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: ["/api/", "/my-space"] },
      { userAgent: COLLECTORS, disallow: "/" },
    ],
  };
}
