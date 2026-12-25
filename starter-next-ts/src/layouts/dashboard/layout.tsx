'use client';

import type { Breakpoint } from '@mui/material/styles';
import type { NavItemProps, NavSectionProps } from 'src/components/nav-section';
import type { MainSectionProps, LayoutSectionProps, HeaderSectionProps } from '../core';

import { merge } from 'es-toolkit';
import { useMemo, useState } from 'react';
import { useBoolean } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { useTheme } from '@mui/material/styles';
import { iconButtonClasses } from '@mui/material/IconButton';

import { paths } from 'src/routes/paths';
import { usePathname } from 'src/routes/hooks';

import { _contacts } from 'src/_mock';

import { Logo } from 'src/components/logo';
import { useSettingsContext } from 'src/components/settings';

import { McBrandBadge } from 'src/sections/maintenance-control/components/mc-shell';
import { useIsMobile } from 'src/sections/maintenance-control/mobile/use-is-mobile';
import { isMcMobileReadyPath } from 'src/sections/maintenance-control/mobile/mobile-routes';
import { NewTicketModal } from 'src/sections/maintenance-control/components/new-ticket-modal';
import { hasFullAccess, canAccessMcPath } from 'src/sections/maintenance-control/permissions';
import { useMcCurrentUser } from 'src/sections/maintenance-control/context/current-user-context';
import { NotificationsBell } from 'src/sections/maintenance-control/components/notifications-bell';

import { useMockedUser } from 'src/auth/hooks';

import { NavMobile } from './nav-mobile';
import { VerticalDivider } from './content';
import { NavVertical } from './nav-vertical';
import { NavHorizontal } from './nav-horizontal';
import { _account } from '../nav-config-account';
import { Searchbar } from '../components/searchbar';
import { _workspaces } from '../nav-config-workspace';
import { MenuButton } from '../components/menu-button';
import { AccountDrawer } from '../components/account-drawer';
import { SettingsButton } from '../components/settings-button';
import { LanguagePopover } from '../components/language-popover';
import { ContactsPopover } from '../components/contacts-popover';
import { WorkspacesPopover } from '../components/workspaces-popover';
import { navData as dashboardNavData } from '../nav-config-dashboard';
import { dashboardLayoutVars, dashboardNavColorVars } from './css-vars';
import { MainSection, layoutClasses, HeaderSection, LayoutSection } from '../core';

// ----------------------------------------------------------------------

type LayoutBaseProps = Pick<LayoutSectionProps, 'sx' | 'children' | 'cssVars'>;

export type DashboardLayoutProps = LayoutBaseProps & {
  layoutQuery?: Breakpoint;
  slotProps?: {
    header?: HeaderSectionProps;
    nav?: {
      data?: NavSectionProps['data'];
    };
    main?: MainSectionProps;
  };
};

export function DashboardLayout({
  sx,
  cssVars,
  children,
  slotProps,
  layoutQuery = 'lg',
}: DashboardLayoutProps) {
  const theme = useTheme();
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const compactMobileHeader = isMobile && isMcMobileReadyPath(pathname);

  const { user } = useMockedUser();
  const mcUser = useMcCurrentUser();
  const fullAccess = hasFullAccess(mcUser);

  const settings = useSettingsContext();

  const navVars = dashboardNavColorVars(theme, settings.state.navColor, settings.state.navLayout);

  const { value: open, onFalse: onClose, onTrue: onOpen } = useBoolean();
  const {
    value: newTicketOpen,
    onFalse: onCloseNewTicket,
    onTrue: onOpenNewTicket,
  } = useBoolean();
  const [ticketToast, setTicketToast] = useState<string | null>(null);

  const rawNavData = slotProps?.nav?.data ?? dashboardNavData;
  const navData = useMemo(() => {
    const restrict = Boolean(mcUser && !fullAccess);
    return rawNavData
      .map((section) => ({
        ...section,
        items: section.items
          .filter((item) => !restrict || item.path === paths.dashboard.maintenanceControl.root)
          .map((item) => ({
            ...item,
            children: item.children
              ?.filter((child) => !restrict || canAccessMcPath(mcUser, child.path))
              .map((child) =>
                child.path === '#new-ticket'
                  ? {
                      ...child,
                      onAction: () => {
                        onClose();
                        onOpenNewTicket();
                      },
                    }
                  : {
                      ...child,
                      // Nested menus (e.g. tracking > cancel requests) follow the same rules.
                      children: child.children?.filter(
                        (grandchild) => !restrict || canAccessMcPath(mcUser, grandchild.path)
                      ),
                    }
              ),
          }))
          .filter((item) => !restrict || !item.children || item.children.length > 0),
      }))
      .filter((section) => !restrict || section.items.length > 0);
  }, [rawNavData, onClose, onOpenNewTicket, mcUser, fullAccess]);

  const isNavMini = settings.state.navLayout === 'mini';
  const isNavHorizontal = settings.state.navLayout === 'horizontal';
  const isNavVertical = isNavMini || settings.state.navLayout === 'vertical';

  const canDisplayItemByRole = (allowedRoles: NavItemProps['allowedRoles']): boolean =>
    !allowedRoles?.includes(user?.role);

  const renderHeader = () => {
    const headerSlotProps: HeaderSectionProps['slotProps'] = {
      container: {
        maxWidth: false,
        sx: {
          ...(isNavVertical && { px: { [layoutQuery]: 5 } }),
          ...(isNavHorizontal && {
            bgcolor: 'var(--layout-nav-bg)',
            height: { [layoutQuery]: 'var(--layout-nav-horizontal-height)' },
            [`& .${iconButtonClasses.root}`]: { color: 'var(--layout-nav-text-secondary-color)' },
          }),
        },
      },
    };

    const headerSlots: HeaderSectionProps['slots'] = {
      topArea: (
        <Alert severity="info" sx={{ display: 'none', borderRadius: 0 }}>
          This is an info Alert.
        </Alert>
      ),
      bottomArea: isNavHorizontal ? (
        <NavHorizontal
          data={navData}
          layoutQuery={layoutQuery}
          cssVars={navVars.section}
          checkPermissions={canDisplayItemByRole}
        />
      ) : null,
      leftArea: (
        <>
          {/** @slot Nav mobile */}
          <MenuButton
            onClick={onOpen}
            sx={{ mr: 1, ml: -1, [theme.breakpoints.up(layoutQuery)]: { display: 'none' } }}
          />
          <NavMobile
            data={navData}
            open={open}
            onClose={onClose}
            cssVars={navVars.section}
            checkPermissions={canDisplayItemByRole}
          />

          {compactMobileHeader && (
            <Box sx={{ ml: 0.5, display: 'flex', alignItems: 'center', '& img': { width: 74 } }}>
              <McBrandBadge compact />
            </Box>
          )}

          {/** @slot Logo */}
          {isNavHorizontal && (
            <Logo
              sx={{
                display: 'none',
                [theme.breakpoints.up(layoutQuery)]: { display: 'inline-flex' },
              }}
            />
          )}

          {/** @slot Divider */}
          {isNavHorizontal && (
            <VerticalDivider sx={{ [theme.breakpoints.up(layoutQuery)]: { display: 'flex' } }} />
          )}

          {/** @slot Workspace popover */}
          {!compactMobileHeader && (
            <WorkspacesPopover
              data={_workspaces}
              sx={{ ...(isNavHorizontal && { color: 'var(--layout-nav-text-primary-color)' }) }}
            />
          )}
        </>
      ),
      rightArea: (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: compactMobileHeader ? 0.25 : { xs: 0, sm: 0.75 },
          }}
        >
          {/** @slot Searchbar */}
          <Searchbar data={navData} sx={compactMobileHeader ? { display: 'none' } : undefined} />

          {/** @slot Language popover */}
          {!compactMobileHeader && (
            <LanguagePopover
              data={[
                { value: 'en', label: 'English', countryCode: 'GB' },
                { value: 'fr', label: 'French', countryCode: 'FR' },
                { value: 'vi', label: 'Vietnamese', countryCode: 'VN' },
                { value: 'cn', label: 'Chinese', countryCode: 'CN' },
                { value: 'ar', label: 'Arabic', countryCode: 'SA' },
              ]}
            />
          )}

          {/** @slot Notifications popover */}
          <NotificationsBell />

          {/** @slot Contacts popover */}
          {!compactMobileHeader && <ContactsPopover data={_contacts} />}

          {/** @slot Settings button */}
          {!compactMobileHeader && <SettingsButton />}

          {/** @slot Account drawer */}
          <AccountDrawer data={_account} />
        </Box>
      ),
    };

    return (
      <HeaderSection
        layoutQuery={layoutQuery}
        disableElevation={isNavVertical}
        {...slotProps?.header}
        slots={{ ...headerSlots, ...slotProps?.header?.slots }}
        slotProps={merge(headerSlotProps, slotProps?.header?.slotProps ?? {})}
        sx={
          compactMobileHeader
            ? {
                '--layout-header-mobile-height': '56px',
                bgcolor: 'rgba(246, 248, 246, 0.94)',
              }
            : slotProps?.header?.sx
        }
      />
    );
  };

  const renderSidebar = () => (
    <NavVertical
      data={navData}
      isNavMini={isNavMini}
      layoutQuery={layoutQuery}
      cssVars={navVars.section}
      checkPermissions={canDisplayItemByRole}
      onToggleNav={() =>
        settings.setField(
          'navLayout',
          settings.state.navLayout === 'vertical' ? 'mini' : 'vertical'
        )
      }
    />
  );

  const renderFooter = () => null;

  const renderMain = () => <MainSection {...slotProps?.main}>{children}</MainSection>;

  return (
    <LayoutSection
      /** **************************************
       * @Header
       *************************************** */
      headerSection={renderHeader()}
      /** **************************************
       * @Sidebar
       *************************************** */
      sidebarSection={isNavHorizontal ? null : renderSidebar()}
      /** **************************************
       * @Footer
       *************************************** */
      footerSection={renderFooter()}
      /** **************************************
       * @Styles
       *************************************** */
      cssVars={{ ...dashboardLayoutVars(theme), ...navVars.layout, ...cssVars }}
      sx={[
        {
          [`& .${layoutClasses.sidebarContainer}`]: {
            [theme.breakpoints.up(layoutQuery)]: {
              pl: isNavMini ? 'var(--layout-nav-mini-width)' : 'var(--layout-nav-vertical-width)',
              transition: theme.transitions.create(['padding-left'], {
                easing: 'var(--layout-transition-easing)',
                duration: 'var(--layout-transition-duration)',
              }),
            },
          },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {renderMain()}

      <NewTicketModal
        open={newTicketOpen}
        onClose={onCloseNewTicket}
        onCreated={(ticketNo) => {
          setTicketToast(`ส่งใบแจ้งซ่อม ${ticketNo} เรียบร้อยแล้ว`);
          setTimeout(() => window.location.reload(), 1000);
        }}
      />

      <Snackbar
        open={Boolean(ticketToast)}
        autoHideDuration={3000}
        onClose={() => setTicketToast(null)}
        message={ticketToast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      />
    </LayoutSection>
  );
}
