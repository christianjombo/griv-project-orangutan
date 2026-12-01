import { brandingStore } from "@/lib/demo/settings/business";
import { cn } from "@/lib/utils";

/** Shared customer-facing identity; uploaded logos never replace Griv's own brand. */
export function MerchantBrand({ name, className }: { name: string; className?: string }) {
  const branding = brandingStore.use();
  return branding.logo ? <img src={branding.logo} alt={`${name} logo`} className={cn("h-10 w-10 shrink-0 object-contain", className)} />
    : <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-md bg-primary font-bold text-primary-foreground", className)}>{name.slice(0, 2).toUpperCase()}</span>;
}