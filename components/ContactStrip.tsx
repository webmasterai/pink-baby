import {
  DEFAULT_HEADER_CHROME_BACKGROUND,
  normalizeHeaderChromeBackground,
} from "@/lib/cms/header-chrome";
import {
  getHeaderContent,
  getSiteContent,
  type HeaderCmsPayload,
} from "@/lib/cms/site-content";
import type { SiteCmsPayload } from "@/lib/cms/types";

const STRIP_TEXT = "#263445";
const STRIP_BORDER = "#E8E8EC";

export function ContactStrip({
  site: siteProp,
  header: headerProp,
}: {
  site?: SiteCmsPayload;
  header?: HeaderCmsPayload | null;
}) {
  const site = siteProp ?? getSiteContent();
  const header = headerProp === undefined ? getHeaderContent() : headerProp;
  const { whatsapp, call } = site.contact;
  const stripBackground = normalizeHeaderChromeBackground(
    header?.chromeBackground ?? DEFAULT_HEADER_CHROME_BACKGROUND,
  );

  return (
    <div
      className="w-full"
      style={{
        backgroundImage: stripBackground,
        borderBottom: `1px solid ${STRIP_BORDER}`,
        color: STRIP_TEXT,
      }}
    >
      <div className="pb-container grid grid-cols-1 items-center gap-1 py-1.5 text-[0.8rem] sm:grid-cols-3 md:text-[0.85rem]">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-medium sm:justify-start">
          <a
            href={whatsapp.href}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:underline"
            style={{ color: STRIP_TEXT }}
          >
            WhatsApp: {whatsapp.display}
          </a>
          <a
            href={call.href}
            className="hover:underline"
            style={{ color: STRIP_TEXT }}
          >
            Call: {call.display}
          </a>
        </div>
        <p
          className="text-center font-medium tracking-wide"
          style={{ color: STRIP_TEXT }}
        >
          {site.tagline}{" "}
          <span aria-hidden="true" style={{ color: STRIP_TEXT }}>
            ♥
          </span>
        </p>
        <a
          href={site.contact.emailHref}
          className="hidden text-right font-medium hover:underline sm:block"
          style={{ color: STRIP_TEXT }}
        >
          {site.contact.email}
        </a>
      </div>
    </div>
  );
}
