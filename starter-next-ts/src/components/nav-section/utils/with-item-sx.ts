import type { NavItemDataProps, NavItemSlotProps } from '../types';

// ----------------------------------------------------------------------

/** Adds the styles set on one menu item after the styles shared by its level. */
export function withItemSx(
  slotProps: NavItemSlotProps | undefined,
  sx: NavItemDataProps['sx']
): NavItemSlotProps | undefined {
  if (!sx) return slotProps;
  const shared = slotProps?.sx ?? [];
  return {
    ...slotProps,
    sx: [...(Array.isArray(shared) ? shared : [shared]), ...(Array.isArray(sx) ? sx : [sx])],
  };
}
