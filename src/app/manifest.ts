import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ALDAR Boxing Club",
    short_name: "Aldar Boxing",
    description: "Клубын бүртгэл, хуваарь, ирц, мэдэгдэл",
    lang: "mn",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#101016",
    theme_color: "#101016",
    icons: [
      { src: "/aldar-192.png", sizes: "192x192", type: "image/png" },
      { src: "/aldar-512.png", sizes: "512x512", type: "image/png" },
      { src: "/aldar-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
