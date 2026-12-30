import Image from "next/image";
import type { Pic } from "@/lib/photos";

/** A cropped, responsive photograph. The wrapper decides the shape and size. */
export function Photo({ pic, className = "", sizes = "(max-width: 1024px) 100vw, 50vw", eager = false, position = "center" }: {
  pic: Pic; className?: string; sizes?: string; eager?: boolean; position?: string;
}) {
  return (
    <div className={`zoom overflow-hidden bg-surface2 ${/\babsolute\b/.test(className) ? "" : "relative"} ${className}`}>
      <Image src={pic.src} alt={pic.alt} fill sizes={sizes} unoptimized={pic.src.startsWith("/files/")} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "auto"} className="object-cover" style={{ objectPosition: position }} />
    </div>
  );
}
