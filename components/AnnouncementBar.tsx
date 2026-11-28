import type { HeaderCmsPayload } from "@/lib/cms/types";
import type { SiteCmsPayload } from "@/lib/cms/types";

type Props = {
  header?: HeaderCmsPayload | null;
  site?: SiteCmsPayload | null;
};

/**
 * Top-of-site festival / promo announcement. Edited in
 * Admin → Header & Announcement Bar.
 */
export function AnnouncementBar({ header, site }: Props) {
  const visible = header?.announcementVisible ?? site?.announcementVisible ?? true;
  if (!visible) return null;

  const text = (header?.announcement || site?.announcement || "").trim();
  if (!text) return null;

  return (
    <div className="border-b border-pb-border/70 bg-white text-pb-charcoal">
      <p className="pb-container px-3 py-2 text-center text-sm font-medium tracking-wide text-pb-charcoal md:text-[0.95rem]">
        {text}
      </p>
    </div>
  );
}
