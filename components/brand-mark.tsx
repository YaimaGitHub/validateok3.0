import Image from "next/image"
import { cn } from "@/lib/utils"

interface BrandMarkProps {
  className?: string
}

export function BrandMark({ className }: BrandMarkProps) {
  return (
    <div
      className={cn(
        "brand-mark relative h-12 w-12 shrink-0 overflow-hidden rounded-xl",
        className
      )}
    >
      <Image
        src="/brand/uplink-logo.jpg"
        alt="Logotipo de UPLINK"
        fill
        priority
        sizes="96px"
        className="brand-mark-photo object-cover object-center"
      />
    </div>
  )
}
