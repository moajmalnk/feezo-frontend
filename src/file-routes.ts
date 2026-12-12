/**
 * Patches FileRoutesByPath for routes the IDE misses while routeTree.gen.ts
 * is @ts-nocheck. Import from router.tsx and from new route modules.
 */
declare module "@tanstack/react-router" {
  interface FileRoutesByPath {
    "/why-feezo": {
      id: "/why-feezo";
      path: "/why-feezo";
      fullPath: "/why-feezo";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/who-is-feezo-for": {
      id: "/who-is-feezo-for";
      path: "/who-is-feezo-for";
      fullPath: "/who-is-feezo-for";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/product": {
      id: "/product";
      path: "/product";
      fullPath: "/product";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/features": {
      id: "/features";
      path: "/features";
      fullPath: "/features";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/setup": {
      id: "/setup";
      path: "/setup";
      fullPath: "/setup";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/pricing": {
      id: "/pricing";
      path: "/pricing";
      fullPath: "/pricing";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/where-we-serve": {
      id: "/where-we-serve";
      path: "/where-we-serve";
      fullPath: "/where-we-serve";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/school-fee-management-software-kerala": {
      id: "/school-fee-management-software-kerala";
      path: "/school-fee-management-software-kerala";
      fullPath: "/school-fee-management-software-kerala";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/school-fee-management-software-uae": {
      id: "/school-fee-management-software-uae";
      path: "/school-fee-management-software-uae";
      fullPath: "/school-fee-management-software-uae";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/school-fee-management-software-saudi-arabia": {
      id: "/school-fee-management-software-saudi-arabia";
      path: "/school-fee-management-software-saudi-arabia";
      fullPath: "/school-fee-management-software-saudi-arabia";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/school-fee-management-software-qatar": {
      id: "/school-fee-management-software-qatar";
      path: "/school-fee-management-software-qatar";
      fullPath: "/school-fee-management-software-qatar";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/school-fee-management-software-kuwait": {
      id: "/school-fee-management-software-kuwait";
      path: "/school-fee-management-software-kuwait";
      fullPath: "/school-fee-management-software-kuwait";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/school-fee-management-software-oman": {
      id: "/school-fee-management-software-oman";
      path: "/school-fee-management-software-oman";
      fullPath: "/school-fee-management-software-oman";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/school-fee-management-software-bahrain": {
      id: "/school-fee-management-software-bahrain";
      path: "/school-fee-management-software-bahrain";
      fullPath: "/school-fee-management-software-bahrain";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/blog": {
      id: "/blog";
      path: "/blog";
      fullPath: "/blog";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/blog/": {
      id: "/blog/";
      path: "/";
      fullPath: "/blog/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/blog/$slug": {
      id: "/blog/$slug";
      path: "/$slug";
      fullPath: "/blog/$slug";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/author": {
      id: "/author";
      path: "/author";
      fullPath: "/author";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/author/": {
      id: "/author/";
      path: "/";
      fullPath: "/author/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/author/$slug": {
      id: "/author/$slug";
      path: "/$slug";
      fullPath: "/author/$slug";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/about": {
      id: "/about";
      path: "/about";
      fullPath: "/about";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/editorial-policy": {
      id: "/editorial-policy";
      path: "/editorial-policy";
      fullPath: "/editorial-policy";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/features/": {
      id: "/features/";
      path: "/";
      fullPath: "/features/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/features/school-fee-management": {
      id: "/features/school-fee-management";
      path: "/school-fee-management";
      fullPath: "/features/school-fee-management";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/features/school-accounting": {
      id: "/features/school-accounting";
      path: "/school-accounting";
      fullPath: "/features/school-accounting";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/compare": {
      id: "/compare";
      path: "/compare";
      fullPath: "/compare";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/compare/": {
      id: "/compare/";
      path: "/";
      fullPath: "/compare/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/compare/$slug": {
      id: "/compare/$slug";
      path: "/$slug";
      fullPath: "/compare/$slug";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/solutions": {
      id: "/solutions";
      path: "/solutions";
      fullPath: "/solutions";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/solutions/": {
      id: "/solutions/";
      path: "/";
      fullPath: "/solutions/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/solutions/$slug": {
      id: "/solutions/$slug";
      path: "/$slug";
      fullPath: "/solutions/$slug";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tools/fee-reminder-generator": {
      id: "/tools/fee-reminder-generator";
      path: "/tools/fee-reminder-generator";
      fullPath: "/tools/fee-reminder-generator";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tools/late-fee-calculator": {
      id: "/tools/late-fee-calculator";
      path: "/tools/late-fee-calculator";
      fullPath: "/tools/late-fee-calculator";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tools/fee-collection-rate-calculator": {
      id: "/tools/fee-collection-rate-calculator";
      path: "/tools/fee-collection-rate-calculator";
      fullPath: "/tools/fee-collection-rate-calculator";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/download": {
      id: "/download";
      path: "/download";
      fullPath: "/download";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/support": {
      id: "/support";
      path: "/support";
      fullPath: "/support";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/terms": {
      id: "/terms";
      path: "/terms";
      fullPath: "/terms";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/privacy": {
      id: "/privacy";
      path: "/privacy";
      fullPath: "/privacy";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/refund-policy": {
      id: "/refund-policy";
      path: "/refund-policy";
      fullPath: "/refund-policy";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/payment-policy": {
      id: "/payment-policy";
      path: "/payment-policy";
      fullPath: "/payment-policy";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/data-deletion": {
      id: "/data-deletion";
      path: "/data-deletion";
      fullPath: "/data-deletion";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/signup": {
      id: "/signup";
      path: "/signup";
      fullPath: "/signup";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/signup/": {
      id: "/signup/";
      path: "/";
      fullPath: "/signup/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/signup/$step": {
      id: "/signup/$step";
      path: "/$step";
      fullPath: "/signup/$step";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tenant/ai": {
      id: "/tenant/ai";
      path: "/ai";
      fullPath: "/tenant/ai";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tenant/finance_/$view": {
      id: "/tenant/finance_/$view";
      path: "/finance/$view";
      fullPath: "/tenant/finance/$view";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tenant/attendance": {
      id: "/tenant/attendance";
      path: "/attendance";
      fullPath: "/tenant/attendance";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tenant/academics": {
      id: "/tenant/academics";
      path: "/academics";
      fullPath: "/tenant/academics";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/tenant/parents": {
      id: "/tenant/parents";
      path: "/parents";
      fullPath: "/tenant/parents";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs": {
      id: "/super-admin/blogs";
      path: "/blogs";
      fullPath: "/super-admin/blogs";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs/": {
      id: "/super-admin/blogs/";
      path: "/";
      fullPath: "/super-admin/blogs/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs/new": {
      id: "/super-admin/blogs/new";
      path: "/new";
      fullPath: "/super-admin/blogs/new";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs/seo": {
      id: "/super-admin/blogs/seo";
      path: "/seo";
      fullPath: "/super-admin/blogs/seo";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs/growth": {
      id: "/super-admin/blogs/growth";
      path: "/growth";
      fullPath: "/super-admin/blogs/growth";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs/growth/": {
      id: "/super-admin/blogs/growth/";
      path: "/";
      fullPath: "/super-admin/blogs/growth/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs/growth/$tab": {
      id: "/super-admin/blogs/growth/$tab";
      path: "/$tab";
      fullPath: "/super-admin/blogs/growth/$tab";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/blogs/$blogId": {
      id: "/super-admin/blogs/$blogId";
      path: "/$blogId";
      fullPath: "/super-admin/blogs/$blogId";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/leads": {
      id: "/super-admin/leads";
      path: "/leads";
      fullPath: "/super-admin/leads";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/leads/": {
      id: "/super-admin/leads/";
      path: "/";
      fullPath: "/super-admin/leads/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/leads/$leadId": {
      id: "/super-admin/leads/$leadId";
      path: "/$leadId";
      fullPath: "/super-admin/leads/$leadId";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/support/auto-reply": {
      id: "/super-admin/support/auto-reply";
      path: "/auto-reply";
      fullPath: "/super-admin/support/auto-reply";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/support/leads": {
      id: "/super-admin/support/leads";
      path: "/leads";
      fullPath: "/super-admin/support/leads";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/super-admin/support/settlement-setup": {
      id: "/super-admin/support/settlement-setup";
      path: "/settlement-setup";
      fullPath: "/super-admin/support/settlement-setup";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/staff/collect/$token": {
      id: "/staff/collect/$token";
      path: "/staff/collect/$token";
      fullPath: "/staff/collect/$token";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family": {
      id: "/family";
      path: "/family";
      fullPath: "/family";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/": {
      id: "/family/";
      path: "/";
      fullPath: "/family/";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/login": {
      id: "/family/login";
      path: "/login";
      fullPath: "/family/login";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/join/$token": {
      id: "/family/join/$token";
      path: "/join/$token";
      fullPath: "/family/join/$token";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/academics": {
      id: "/family/academics";
      path: "/academics";
      fullPath: "/family/academics";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/attendance": {
      id: "/family/attendance";
      path: "/attendance";
      fullPath: "/family/attendance";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/fees": {
      id: "/family/fees";
      path: "/fees";
      fullPath: "/family/fees";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/leave": {
      id: "/family/leave";
      path: "/leave";
      fullPath: "/family/leave";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/notifications": {
      id: "/family/notifications";
      path: "/notifications";
      fullPath: "/family/notifications";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
    "/family/settings": {
      id: "/family/settings";
      path: "/settings";
      fullPath: "/family/settings";
      preLoaderRoute: unknown;
      parentRoute: unknown;
    };
  }
}

export {};
