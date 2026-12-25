import type { ContentSection } from "./content-blocks";
import content from "./download-page-content.json";

export const DOWNLOAD_PAGE_CONTENT = content as unknown as Omit<typeof content, "sections"> & {
  sections: ContentSection[];
};
