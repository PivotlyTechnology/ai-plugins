// Page registry: page_slug → the component that renders that page.
// Register every page written under src/pages/ here, keyed by its page_slug (the same slug as in
// surface.json and the app_page manifest) as a literal key: 'apg-orders': OrdersPage. Never register a
// page through a spread, a computed key or a later assignment: `npm run verify` reads only literal keys. A page with no entry renders with GenericPage, the default
// data-driven page. `npm run verify` fails when a page file in this folder is not registered.
//
// import { OrdersPage } from './OrdersPage';

export const PAGES = {
  // 'apg-orders': OrdersPage,
};
