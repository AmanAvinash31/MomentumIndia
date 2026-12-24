export const SITE_NAME = "The Momentum India";
export const SITE_ORIGIN = "https://themomentumindia.com";
export const HOME_TITLE = "The Momentum India – Indian Sports Events, Athletes & News";
export const HOME_DESCRIPTION = "Find sports events in your city, plan your visit, save dates to your calendar and follow Indian athletes, results and news.";

// Official publication social profiles for Organization schema sameAs.
export const BRAND_PROFILES: readonly { label: string; url: string }[] = [
  { label: "X", url: "https://x.com/themomentumin" },
  { label: "Reddit", url: "https://www.reddit.com/r/TheMomentumIndia" },
];

export const ORG_ID = SITE_ORIGIN + "/#organization";
export const WEBSITE_ID = SITE_ORIGIN + "/#website";

export function organizationEntity() {
  const home = SITE_ORIGIN + "/";
  const links = BRAND_PROFILES.map(profile => profile.url);
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: SITE_NAME,
    url: home,
    logo: {
      "@type": "ImageObject",
      url: home + "icon-512.png",
      width: 512,
      height: 512,
    },
    ...(links.length ? { sameAs: links } : {}),
  };
}

export function brandEntities() {
  const home = SITE_ORIGIN + "/";
  return [
    {
      "@context": "https://schema.org", "@type": "WebSite", "@id": WEBSITE_ID,
      name: SITE_NAME, alternateName: "themomentumindia", url: home,
      description: HOME_DESCRIPTION, publisher: { "@id": ORG_ID },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_ORIGIN}/events?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    organizationEntity(),
  ];
}

export const BOT_CONTACT = "hello@themomentumindia.com";
