import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "OMNIHOLIC",
    short_name: "OMNIHOLIC",
    description: "Omniholic.com — Licensed software subscriptions, AI tools, creative suites, and developer APIs.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#0071E3",
    icons: [
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
    ],
  };
}
