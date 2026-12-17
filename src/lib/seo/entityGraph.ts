/**
 * Connected schema.org graph: every page emits one `@graph` script whose nodes reference
 * stable `@id`s for the organization, website, software and people.
 * Edge-safe (no DOM / API client imports) — used by the app, middleware and blog renderers.
 */
import entities from "./entity-graph.json";

export const SITE_ORIGIN_FOR_GRAPH = "https://www.feezo.app";

export const ENTITY_IDS = {
  organization: `${SITE_ORIGIN_FOR_GRAPH}/#organization`,
  website: `${SITE_ORIGIN_FOR_GRAPH}/#website`,
  software: `${SITE_ORIGIN_FOR_GRAPH}/#software`,
  logo: `${SITE_ORIGIN_FOR_GRAPH}/#logo`,
  blog: `${SITE_ORIGIN_FOR_GRAPH}/blog#blog`,
  /** Malappuram LocalBusiness — NAP must stay identical to organization.address / telephone. */
  localBusiness: `${SITE_ORIGIN_FOR_GRAPH}/#localbusiness`,
} as const;

export type LdNode = Record<string, unknown>;

export function authorPageUrl(slug: string): string {
  return `${SITE_ORIGIN_FOR_GRAPH}/author/${encodeURIComponent(slug)}`;
}

export function personId(slug: string): string {
  return `${authorPageUrl(slug)}#person`;
}

export function articleId(canonical: string): string {
  return `${canonical.replace(/\/+$/, "")}#article`;
}

/** Organization, WebSite (with SearchAction) and SoftwareApplication nodes. */
export function siteEntityNodes(): LdNode[] {
  return [entities.organization, entities.website, entities.software].map((node) => ({ ...node }));
}

/**
 * LocalBusiness node for contact / Kerala pages — NAP copied from Organization only.
 * Owner TODO: confirm GBP matches entity-graph.json address/telephone before adding more offices.
 */
export function localBusinessNode(opts?: { url?: string; name?: string }): LdNode {
  const org = entities.organization;
  return {
    "@type": "LocalBusiness",
    "@id": ENTITY_IDS.localBusiness,
    name: opts?.name ?? org.name,
    url: opts?.url ?? org.url,
    image: { "@id": ENTITY_IDS.logo },
    email: org.email,
    // Same E.164 value as Organization.telephone — keep in sync for GBP NAP.
    telephone: org.telephone,
    address: org.address,
    parentOrganization: { "@id": ENTITY_IDS.organization },
    areaServed: org.areaServed,
    // Owner TODO: append verified sameAs (GBP maps URL, LinkedIn, etc.) only after confirmation.
  };
}

export type PersonInput = {
  slug?: string;
  name: string;
  role?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  linkedinUrl?: string | null;
  credentials?: string | null;
};

export function personNode(person: PersonInput): LdNode {
  const node: LdNode = {
    "@type": "Person",
    name: person.name,
    worksFor: { "@id": ENTITY_IDS.organization },
  };
  if (person.slug) {
    node["@id"] = personId(person.slug);
    node.url = authorPageUrl(person.slug);
  }
  if (person.role) node.jobTitle = person.role;
  if (person.bio) node.description = person.bio;
  if (person.avatarUrl) node.image = person.avatarUrl;
  if (person.linkedinUrl) node.sameAs = [person.linkedinUrl];
  if (person.credentials) node.hasCredential = { "@type": "EducationalOccupationalCredential", name: person.credentials };
  return node;
}

/**
 * Merge page nodes with the sitewide entities into one graph.
 * Strips per-node `@context`, and drops page nodes that duplicate a site entity `@id`.
 */
export function buildEntityGraph(pageNodes: LdNode[], includeSite = true): LdNode {
  const nodes: LdNode[] = [];
  const seen = new Set<string>();
  const push = (node: LdNode) => {
    const { "@context": _ctx, ...rest } = node;
    const id = typeof rest["@id"] === "string" ? (rest["@id"] as string) : null;
    if (id) {
      if (seen.has(id)) return;
      seen.add(id);
    }
    nodes.push(rest);
  };
  if (includeSite) siteEntityNodes().forEach(push);
  pageNodes.forEach(push);
  return { "@context": "https://schema.org", "@graph": nodes };
}

export function entityGraphScript(pageNodes: LdNode[], includeSite = true): string {
  const graph = buildEntityGraph(pageNodes, includeSite);
  return `<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, "\\u003c")}</script>`;
}
