import { createHashHistory, createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { PiecePage } from './PiecePage.tsx';
import { bundledPiece } from '../score/library.ts';

const rootRoute = createRootRoute();

const pieceRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: () => <PiecePage piece={bundledPiece} />
});

export const router = createRouter({
  routeTree: rootRoute.addChildren([pieceRoute]),
  history: createHashHistory()
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
