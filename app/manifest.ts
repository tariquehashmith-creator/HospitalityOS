import type { MetadataRoute } from "next"
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HospitalityOS",
    short_name: "HospitalityOS",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f8fa",
    theme_color: "#00895f",
    icons: [192, 512].map((size) => ({
      src: "/icon-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
    })),
  }
}
