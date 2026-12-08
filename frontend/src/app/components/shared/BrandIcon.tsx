import { MikeIcon } from "@mike/ui";
import { BRAND_LOGO_URL } from "@/app/lib/brand";

/**
 * The app's own mark: the deployment's configured logo (BRAND_LOGO_URL), or
 * the Mike icon when none is set. Decorative, since the app's name is always
 * written beside it or the surrounding control carries its own label.
 */
export function BrandIcon({ size }: { size: number }) {
    if (!BRAND_LOGO_URL) return <MikeIcon size={size} />;
    return (
        // eslint-disable-next-line @next/next/no-img-element -- an operator-configured URL that may be on another host
        <img
            data-slot="brand-logo"
            src={BRAND_LOGO_URL}
            alt=""
            className="block object-contain"
            style={{ width: size, height: size }}
        />
    );
}
