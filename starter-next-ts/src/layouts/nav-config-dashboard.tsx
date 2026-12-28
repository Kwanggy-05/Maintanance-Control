import type { NavSectionProps } from 'src/components/nav-section';

import { paths } from 'src/routes/paths';

import { CONFIG } from 'src/global-config';

import { Iconify } from 'src/components/iconify';
import { SvgColor } from 'src/components/svg-color';
import { navSectionClasses } from 'src/components/nav-section';

import { MC_COLORS } from 'src/sections/maintenance-control/theme';

// ----------------------------------------------------------------------

const icon = (name: string) => (
  <SvgColor src={`${CONFIG.assetsDir}/assets/icons/navbar/${name}.svg`} />
);

const ICONS = {
  params: icon('ic-params'),
};

// ----------------------------------------------------------------------

export const navData: NavSectionProps['data'] = [
  {
    subheader: 'งานซ่อมบำรุง',
    items: [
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
