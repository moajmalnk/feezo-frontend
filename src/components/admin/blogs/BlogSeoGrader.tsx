/**
 * Compatibility shim for older imports / open editor tabs.
 * Prefer `BlogOnPageSeoPanel` for new code.
 */
export { BlogOnPageSeoPanel as BlogSeoGrader } from "./BlogOnPageSeoPanel";
export { BlogOnPageSeoPanel } from "./BlogOnPageSeoPanel";
export {
  gradeBlogSeo,
  SEO_GROUP_LABELS,
  type SeoCheck,
  type SeoCheckStatus,
  type SeoGradeInput,
  type SeoGradeResult,
} from "./blogSeoGradeLogic";
