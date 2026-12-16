'use client';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { ChevronDownIcon } from './icons';
import { ServicePage } from './service-shell';
import { SERVICE_COLORS, serviceInputSx } from './theme';

// ----------------------------------------------------------------------

const TOTAL_JOB_COUNT = 561;

const FILTERS = [
  'ทุกสถานะ',
  'รอช่างรับ',
  'รับงาน',
  'กำลังซ่อม',
  'รออะไหล่',
  'ดำเนินการซ่อมเรียบร้อย',
  'ปิดงาน',
  'ยกเลิกงาน',
];

type MockJob = {
  id: string;
  createdAt: string;
  category: string;
  issue: string;
  urgency: string;
  reporter: string;
  statusChip: string;
  statusText: string;
};

const MOCK_JOBS: MockJob[] = [
  {
    id: 'MT-2612-00569',
    createdAt: '4/12/2569 08:42:00',
    category: 'งานไอที',
    issue: 'เครื่องปริ้นบาร์ปริ้นไม่ได้',
    urgency: 'ปกติ',
    reporter: 'จุฑามาศ ถา*** · โครงสร้าง1',
    statusChip: 'รอช่างรับ',
    statusText: 'รอช่างรับงาน',
  },
  {
    id: 'MT-2612-00541',
    createdAt: '3/12/2569 14:20:00',
    category: 'งานซ่อมบำรุงทั่วไป',
    issue: 'หลอดไฟทางเดินชั้น 2 ดับ',
    urgency: 'ด่วน',
    reporter: 'สมชาย ใ*** · คลังสินค้า',
    statusChip: 'กำลังซ่อม',
    statusText: 'ช่างกำลังดำเนินการ',
  },
  {
    id: 'MT-2612-00518',
    createdAt: '2/12/2569 09:15:00',
    category: 'งานไฟฟ้า',
    issue: 'ปลั๊กไฟห้องประชุมไม่จ่ายไฟ',
    urgency: 'ปกติ',
    reporter: 'อรพรรณ ส*** · สำนักงานใหญ่',
    statusChip: 'ปิดงาน',
    statusText: 'ซ่อมเรียบร้อย',
  },
];

function FilterChip({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <Box
      component="button"
      type="button"
      onClick={onClick}
      sx={{
        height: 50,
        px: '20px',
        borderRadius: '99px',
        border: selected
          ? `2px solid ${SERVICE_COLORS.yellow}`
          : `1px solid ${SERVICE_COLORS.chipBorder}`,
        bgcolor: selected ? SERVICE_COLORS.selectedBg : SERVICE_COLORS.chipBg,
        color: selected ? '#ffffff' : SERVICE_COLORS.greenLabel,
        fontSize: 15,
        fontWeight: 700,
        fontFamily: 'inherit',
        lineHeight: 1,
        cursor: 'pointer',
        whiteSpace: 'nowrap',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        transition: 'border-color 0.15s, background-color 0.15s',
      }}
    >
      {label}
    </Box>
  );
}

function JobCard({ job }: { job: MockJob }) {
  return (
    <Box
      sx={{
        bgcolor: SERVICE_COLORS.cardBg,
        border: `1px solid ${SERVICE_COLORS.cardBorder}`,
        borderRadius: '18px',
        boxShadow: '0 4px 16px rgba(15, 48, 28, 0.05)',
        p: { xs: '18px', md: '24px' },
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '215px 1fr auto' },
        columnGap: '16px',
        rowGap: '12px',
        alignItems: 'start',
      }}
    >
      <Box>
        <Typography
          sx={{
            fontSize: { xs: 15, md: 16 },
            fontWeight: 700,
            color: SERVICE_COLORS.greenText,
            letterSpacing: '0.01em',
          }}
        >
          {job.id}
        </Typography>
        <Typography sx={{ fontSize: 13, color: SERVICE_COLORS.textSecondary, mt: '4px' }}>
          {job.createdAt}
        </Typography>
      </Box>

      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: SERVICE_COLORS.textSecondary }}>
          {job.category}
        </Typography>
        <Typography sx={{ fontSize: 15, color: SERVICE_COLORS.greenLabel, mt: '5px', lineHeight: 1.5 }}>
          {job.issue}
        </Typography>
        <Typography sx={{ fontSize: 12.5, color: '#52675c', mt: '5px', lineHeight: 1.6 }}>
          ความเร่งด่วน: {job.urgency}
        </Typography>
        <Typography sx={{ fontSize: 12.5, color: '#52675c', lineHeight: 1.6 }}>
          ผู้แจ้ง {job.reporter}
        </Typography>
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: { xs: 'flex-start', md: 'flex-end' },
          justifyContent: 'space-between',
          gap: { xs: 1.5, md: 2 },
          minHeight: { md: 178 },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: { xs: 'flex-start', md: 'flex-end' } }}>
          <Box
            sx={{
              px: '12px',
              py: '4px',
              borderRadius: '99px',
              bgcolor: '#edf1ee',
              color: '#657a6e',
              fontSize: 11.5,
              fontWeight: 700,
              lineHeight: 1.5,
            }}
          >
            {job.statusChip}
          </Box>
          <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: '#2f4237', mt: '7px' }}>
            {job.statusText}
          </Typography>
        </Box>

        <Box
          component="button"
          type="button"
          sx={{
            height: 40,
            px: '16px',
            borderRadius: '10px',
            border: 0,
            bgcolor: '#e9f3ec',
            color: SERVICE_COLORS.greenText,
            fontSize: 13,
            fontWeight: 700,
            fontFamily: 'inherit',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            transition: 'background-color 0.15s',
            '&:hover': { bgcolor: '#dcebe2' },
          }}
        >
          ดูสถานะ
          <ChevronDownIcon size={14} />
        </Box>
      </Box>
    </Box>
  );
}

// ----------------------------------------------------------------------

export function TrackingView() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ทุกสถานะ');

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return MOCK_JOBS.filter((job) => {
      const matchFilter = filter === 'ทุกสถานะ' || job.statusChip === filter;
      const matchQuery =
        !query ||
        job.id.toLowerCase().includes(query) ||
        job.issue.toLowerCase().includes(query) ||
        job.reporter.toLowerCase().includes(query) ||
        job.category.toLowerCase().includes(query);

      return matchFilter && matchQuery;
    });
  }, [filter, search]);

  const isDefaultView = filter === 'ทุกสถานะ' && !search.trim();
  const resultCount = isDefaultView ? TOTAL_JOB_COUNT : filteredJobs.length;

  return (
    <ServicePage activeTab="tracking">
      {/* Hero banner */}
      <Box
        sx={{
          mb: '28px',
          px: { xs: '20px', md: '28px' },
          py: { xs: '18px', md: '25px' },
          minHeight: { md: 116 },
          borderRadius: '18px',
          background: SERVICE_COLORS.greenBanner,
          boxShadow: '0 4px 14px rgba(8, 45, 25, 0.06)',
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'flex-start', sm: 'center' },
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography
            component="h1"
            sx={{
              color: '#ffffff',
              fontSize: { xs: 21, md: 27 },
              fontWeight: 700,
              lineHeight: 1.35,
              letterSpacing: '-0.01em',
            }}
          >
            ติดตามสถานะงานซ่อม
          </Typography>
          <Typography
            sx={{
              color: 'rgba(255,255,255,0.84)',
              fontSize: { xs: 12, md: 13.5 },
              mt: '4px',
            }}
          >
            ค้นหาจากเลขใบงาน หรือเลือกสถานะที่ต้องการดู
          </Typography>
        </Box>

        <Box
          component={RouterLink}
          href={paths.maintenanceService.root}
          sx={{
            height: 48,
            px: '20px',
            borderRadius: '12px',
            bgcolor: SERVICE_COLORS.yellow,
            color: '#12241a',
            fontSize: 15,
            fontWeight: 700,
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            whiteSpace: 'nowrap',
            flexShrink: 0,
            transition: 'background-color 0.15s',
            '&:hover': { bgcolor: SERVICE_COLORS.yellowHover },
          }}
        >
          + แจ้งซ่อมใหม่
        </Box>
      </Box>

      {/* Search card */}
      <Box
        sx={{
          bgcolor: SERVICE_COLORS.cardBg,
          border: `1px solid ${SERVICE_COLORS.cardBorder}`,
          borderRadius: '16px',
          boxShadow: '0 3px 12px rgba(15, 48, 28, 0.04)',
          px: { xs: '14px', md: '20px' },
          py: { xs: '14px', md: '16px' },
          mb: '16px',
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          alignItems: { xs: 'stretch', sm: 'center' },
          gap: { xs: 1.25, sm: '20px' },
        }}
      >
        <Box
          component="input"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="เลขใบงาน ปัญหา หรือผู้แจ้ง"
          sx={{
            ...serviceInputSx,
            height: 48,
            flex: 1,
            fontSize: 14,
            '&:focus': {
              borderColor: SERVICE_COLORS.chipBorder,
              boxShadow: 'none',
              bgcolor: SERVICE_COLORS.inputBg,
            },
          }}
        />
        <Typography
          sx={{
            fontSize: 14.5,
            fontWeight: 700,
            color: SERVICE_COLORS.greenText,
            whiteSpace: 'nowrap',
            textAlign: { xs: 'right', sm: 'left' },
          }}
        >
          พบ {resultCount} ใบงาน
        </Typography>
      </Box>

      {/* Status filters */}
      <Box sx={{ mb: { xs: 2, md: '18px' } }}>
        <Box
          sx={{
            display: 'flex',
            gap: '8px',
            overflowX: 'auto',
            pb: '4px',
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {FILTERS.map((item) => (
            <FilterChip
              key={item}
              label={item}
              selected={filter === item}
              onClick={() => setFilter(item)}
            />
          ))}
        </Box>

        {/* Visual scrollbar matching the mockup */}
        <Box
          aria-hidden="true"
          sx={{
            height: 12,
            mt: '2px',
            bgcolor: SERVICE_COLORS.scrollbarTrack,
            display: 'flex',
            alignItems: 'center',
            px: '5px',
            gap: '5px',
          }}
        >
          <Box
            sx={{
              width: 0,
              height: 0,
              borderTop: '4px solid transparent',
              borderBottom: '4px solid transparent',
              borderRight: `5px solid ${SERVICE_COLORS.scrollbarThumb}`,
            }}
          />
          <Box
            sx={{
              flex: 1,
              height: 6,
              borderRadius: '99px',
              bgcolor: SERVICE_COLORS.scrollbarThumb,
            }}
          />
          <Box
            sx={{
              width: 0,
              height: 0,
              borderTop: '4px solid transparent',
              borderBottom: '4px solid transparent',
              borderLeft: `5px solid ${SERVICE_COLORS.scrollbarThumb}`,
            }}
          />
        </Box>
      </Box>

      {/* Job cards */}
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {filteredJobs.map((job) => (
          <JobCard key={job.id} job={job} />
        ))}

        {filteredJobs.length === 0 && (
          <Box
            sx={{
              bgcolor: SERVICE_COLORS.cardBg,
              border: `1px solid ${SERVICE_COLORS.cardBorder}`,
              borderRadius: '18px',
              py: '46px',
              px: 3,
              textAlign: 'center',
              color: SERVICE_COLORS.textSecondary,
              fontSize: 14,
            }}
          >
            ไม่พบใบงานที่ตรงกับเงื่อนไขการค้นหา
          </Box>
        )}
      </Box>
    </ServicePage>
  );
}
