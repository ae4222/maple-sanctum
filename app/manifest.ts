import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Maple Sanctum",
    short_name: "Maple",
    description: "Dream journal with Maple",
    start_url: "/oracle",
    display: "standalone",
    background_color: "#0a0514",
    theme_color: "#0a0514",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}