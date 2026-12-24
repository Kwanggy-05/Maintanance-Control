import type { NavItemDataProps } from '../types';

import { isActiveLink } from 'minimal-shared/utils';

// ----------------------------------------------------------------------

/** A group is also active when one of its sub-pages is, even if their paths share no prefix. */
export function isNavItemActive(
  pathname: string,
  item: Pick<NavItemDataProps, 'path' | 'deepMatch' | 'children'>
): boolean {
  return (
    isActiveLink(pathname, item.path, item.deepMatch ?? !!item.children) ||
    !!item.children?.some((child) => isNavItemActive(pathname, child))
  );
}
