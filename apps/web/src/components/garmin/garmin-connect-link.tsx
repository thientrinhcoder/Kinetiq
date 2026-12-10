import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";
import { cn } from "@/lib/utils";
import { GARMIN_KEY_URL } from "./garmin-messages";

/** Liên kết "Mở Garmin Connect" tô như nút phụ, mở trang Personal API ở thẻ mới. */
export function GarminConnectLink({ className }: { className?: string }) {
  return (
    <a
      href={GARMIN_KEY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ variant: "secondary" }), "w-full", className)}
    >
      <ExternalLink aria-hidden="true" className="size-5" />
      Mở Garmin Connect
      <span className="sr-only"> (mở trang mới)</span>
    </a>
  );
}
