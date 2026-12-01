import type { ReactNode } from 'react';

/** Dedicated full-bleed layout for Vigas Store (shop.vigas.app & /shop) without main-site bottom nav overlap. */
export default function ShopRouteLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
