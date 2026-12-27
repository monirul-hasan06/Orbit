import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "Orbit", short_name: "Orbit", start_url: "/dashboard", display: "standalone", background_color: "#020617", theme_color: "#0f766e", icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] };
}
