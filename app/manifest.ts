import type { MetadataRoute } from "next";

/** Lets the app be installed to a phone's home screen and open full-screen, like a native app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DaybookLife",
    short_name: "Daybook",
    description: "Your daily book: study hours, money, habits, to-dos and notes in one place.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#1d2b4c",
    theme_color: "#1d2b4c",
    categories: ["productivity", "education", "finance"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the home-screen icon to jump straight to a module.
    shortcuts: [
      { name: "Today", short_name: "Today", url: "/", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Money", short_name: "Money", url: "/money", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "To-Do", short_name: "To-Do", url: "/todo", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
      { name: "Daily notes", short_name: "Notes", url: "/notes", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
