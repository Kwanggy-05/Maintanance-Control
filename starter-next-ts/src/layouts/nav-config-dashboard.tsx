import type { NavSectionProps } from 'src/components/nav-section';

import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { SvgColor } from 'src/components/svg-color';
import { navSectionClasses } from 'src/components/nav-section';

import { MC_COLORS } from 'src/sections/maintenance-control/theme';

// ----------------------------------------------------------------------

const icon = (name: string) => (
  <SvgColor src={`${CONFIG.assetsDir}/assets/icons/navbar/${name}.svg`} />
);

const ICONS = {
  job: icon('ic-job'),
  blog: icon('ic-blog'),
  chat: icon('ic-chat'),
  mail: icon('ic-mail'),
  user: icon('ic-user'),
  file: icon('ic-file'),
  lock: icon('ic-lock'),
  tour: icon('ic-tour'),
  order: icon('ic-order'),
  label: icon('ic-label'),
  blank: icon('ic-blank'),
  kanban: icon('ic-kanban'),
  folder: icon('ic-folder'),
  course: icon('ic-course'),
  params: icon('ic-params'),
  banking: icon('ic-banking'),
  booking: icon('ic-booking'),
  invoice: icon('ic-invoice'),
  product: icon('ic-product'),
  calendar: icon('ic-calendar'),
  disabled: icon('ic-disabled'),
  external: icon('ic-external'),
  subpaths: icon('ic-subpaths'),
  menuItem: icon('ic-menu-item'),
  ecommerce: icon('ic-ecommerce'),
  analytics: icon('ic-analytics'),
  dashboard: icon('ic-dashboard'),
};

// ----------------------------------------------------------------------

export const navData: NavSectionProps['data'] = [
  /**
   * Overview
   */
  {
    subheader: 'Overview',
    items: [
      {
        title: 'One',
        path: paths.dashboard.root,
        icon: ICONS.dashboard,
        info: <Label>v{CONFIG.appVersion}</Label>,
      },
      { title: 'Two', path: paths.dashboard.two, icon: ICONS.ecommerce },
      { title: 'Three', path: paths.dashboard.three, icon: ICONS.analytics },
    ],
  },
  /**
   * Management
   */
  {
    subheader: 'Management',
    items: [
      {
        title: 'Group',
        path: paths.dashboard.group.root,
        icon: ICONS.user,
        children: [
          { title: 'Four', path: paths.dashboard.group.root },
          { title: 'Five', path: paths.dashboard.group.five },
          { title: 'Six', path: paths.dashboard.group.six },
        ],
      },
      {
        title: 'Maintenance Control',
        path: paths.dashboard.maintenanceControl.root,
        icon: ICONS.params,
        children: [
          {
            title: 'แจ้งซ่อมใหม่',
            path: '#new-ticket',
            icon: <Iconify icon="mingcute:add-line" width={18} />,
            sx: {
              bgcolor: MC_COLORS.yellowPrimary,
              color: '#1b1600',
              borderRadius: '12px',
              minHeight: 42,
              px: 1.5,
              my: 0.75,
              '&::before': { display: 'none' },
              '&:hover': { bgcolor: MC_COLORS.yellowHover },
              [`& .${navSectionClasses.item.title}`]: { fontWeight: 700 },
            },
          },
          {
            title: 'ติดตามใบแจ้งซ่อม',
            path: paths.dashboard.maintenanceControl.tracking,
            children: [
              { title: 'ติดตามใบแจ้งซ่อม', path: paths.dashboard.maintenanceControl.tracking },
              { title: 'ภาพรวมงานซ่อม', path: paths.dashboard.maintenanceControl.overview },
              {
                title: 'คำขอยกเลิกใบงาน',
                path: paths.dashboard.maintenanceControl.cancelRequests,
              },
            ],
          },
          {
            title: 'รายงาน',
            path: paths.dashboard.maintenanceControl.report,
            children: [
              { title: 'รายงาน Real-time', path: paths.dashboard.maintenanceControl.realtimeReport },
              { title: 'ประวัติการซ่อม', path: paths.dashboard.maintenanceControl.history },
              { title: 'TV Real-time', path: paths.dashboard.maintenanceControl.tvRealtime },
              {
                title: 'Maintenance Intelligence',
                path: paths.dashboard.maintenanceControl.intelligence,
              },
            ],
          },
          { title: 'Material Request', path: paths.dashboard.maintenanceControl.materialRequest },
          {
            title: 'คลังอะไหล่',
            path: paths.dashboard.maintenanceControl.spareParts,
            children: [
              { title: 'สต๊อกและรับเข้า', path: paths.dashboard.maintenanceControl.spareParts },
              { title: 'เบิกจ่ายและคืน', path: paths.dashboard.maintenanceControl.branchIssue },
            ],
          },
          {
            title: 'ตั้งค่าระบบ',
            path: paths.dashboard.maintenanceControl.settings,
            children: [
              { title: 'ข้อมูลระบบ', path: paths.dashboard.maintenanceControl.settings },
              { title: 'บัญชีสมาชิก', path: paths.dashboard.maintenanceControl.members },
            ],
          },
          // The backup page still works by URL; it is left out of the menu on purpose.
        ],
      },
    ],
  },
];
