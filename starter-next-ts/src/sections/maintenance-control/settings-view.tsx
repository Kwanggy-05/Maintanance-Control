'use client';

import type { GridColDef, GridPaginationModel } from '@mui/x-data-grid';
import type { MasterDataItem } from './mock-data';
import type { McToastMessage } from './toast-message';
import type { AuditLogItem, SettingsAsset, SettingsPmPlan } from './types';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import { DataGrid } from '@mui/x-data-grid';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';

import { fThaiDate } from 'src/utils/format-time';

import { ThaiDatePicker } from 'src/components/thai-date-picker';
import { Iconify, type IconifyName } from 'src/components/iconify';

import { useRunOnce } from './use-run-once';
import { McToast } from './components/mc-toast';
import { PillTabs } from './components/pill-tabs';
import { McPageShell } from './components/mc-shell';
import { toastError, toastWarning } from './toast-message';
import { auditGroupOf, auditGroupsIn, auditActionLabel } from './audit-utils';
import { createAsset, createPmPlan, createMasterData, generateDuePmTickets } from './api-client';
import {
  mcCardSx,
  MC_COLORS,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from './theme';
import {
  PhoneIcon,
  PhonePill,
  PhoneEmpty,
  PhonePager,
  PhoneSheet,
  PhoneSearch,
  FilterChips,
  PhoneSegments,
  type PhoneTone,
} from './components/phone-parts';

// ----------------------------------------------------------------------

type SettingsTab = 'master' | 'machine' | 'pm' | 'audit';

const TABS: { key: SettingsTab; label: string; icon: IconifyName }[] = [
  { key: 'master', label: 'ข้อมูลกลาง', icon: 'mc:database' },
  { key: 'machine', label: 'ทะเบียนอุปกรณ์', icon: 'mc:monitor' },
  { key: 'pm', label: 'แผน PM', icon: 'mc:calendar' },
  { key: 'audit', label: 'Audit Log', icon: 'mc:history' },
];

const MASTER_GROUPS: MasterDataItem['group'][] = [
  'สถานที่',
  'โซน',
  'ประเภทงาน',
  'หัวข้องาน',
  'หน่วยนับ',
  'แผนก',
  'ตำแหน่ง',
];

// Only to tell the filter chips apart; the colors carry no meaning.
const CHIP_COLORS = [
  { color: MC_COLORS.info, bgcolor: MC_COLORS.infoSoft },
  { color: '#166534', bgcolor: MC_COLORS.successSoft },
  { color: '#92400e', bgcolor: '#fef3c7' },
  { color: '#9a3412', bgcolor: MC_COLORS.orangeSoft },
  { color: '#6d28d9', bgcolor: '#ede9fe' },
  { color: '#075985', bgcolor: '#e0f2fe' },
  { color: '#9d174d', bgcolor: '#fce7f3' },
];

const CARDS_PER_PAGE = 10;

const PHONE_TEXT: Record<SettingsTab, { search: string; add?: string }> = {
  master: { search: 'ค้นหารหัส ชื่อ หรือหมวดข้อมูล', add: 'เพิ่มข้อมูลกลาง' },
  machine: { search: 'ค้นหารหัส ชื่อ รุ่น หรือสถานที่', add: 'เพิ่มทะเบียนอุปกรณ์' },
  pm: { search: 'ค้นหาอุปกรณ์ ชื่อแผน หรือ Checklist', add: 'เพิ่มแผน PM' },
  audit: { search: 'ค้นหาผู้ดำเนินการ ข้อมูล หรือรายละเอียด' },
};

type PhoneCard = {
  id: string;
  badge: string;
  aside?: string;
  title: string;
  lines: { text: string; icon?: IconifyName }[];
  status?: { label: string; tone: PhoneTone };
};

/** The add form: a card on the page, or a bottom sheet on a phone. */
function AddPanel({
  phone,
  open,
  title,
  children,
  onClose,
}: {
  phone: boolean;
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  if (phone)
    return (
      <PhoneSheet open={open} title={title} onClose={onClose}>
        {children}
      </PhoneSheet>
    );
  return (
    <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2 }}>{title}</Typography>
      {children}
    </Box>
  );
}

export function SettingsView({
  initialMasterData,
  initialAssets,
  initialPmPlans,
  auditLogs,
}: {
  initialMasterData: MasterDataItem[];
  initialAssets: SettingsAsset[];
  initialPmPlans: SettingsPmPlan[];
  auditLogs: AuditLogItem[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<SettingsTab>('master');
  const [items, setItems] = useState<MasterDataItem[]>(initialMasterData);
  const [group, setGroup] = useState<MasterDataItem['group']>('สถานที่');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [parentCode, setParentCode] = useState('');
  const [order, setOrder] = useState(0);
  const [assetCode, setAssetCode] = useState('');
  const [assetName, setAssetName] = useState('');
  const [assetModel, setAssetModel] = useState('');
  const [assetSerial, setAssetSerial] = useState('');
  const [assetLocation, setAssetLocation] = useState('');
  const [assetZone, setAssetZone] = useState('');
  const [warrantyEnd, setWarrantyEnd] = useState('');
  const [assets, setAssets] = useState<SettingsAsset[]>(initialAssets);
  const [pmAsset, setPmAsset] = useState('');
  const [pmName, setPmName] = useState('');
  const [pmFrequency, setPmFrequency] = useState(30);
  const [pmNextDue, setPmNextDue] = useState('');
  const [pmChecklist, setPmChecklist] = useState('');
  const [pmPlans, setPmPlans] = useState<SettingsPmPlan[]>(initialPmPlans);
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const { running, runOnce } = useRunOnce(setToast);
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [sheetOpen, setSheetOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  // Shared by the phone cards and the desktop tables
  const [listPage, setListPage] = useState(0);
  const [tablePageSize, setTablePageSize] = useState(10);
  // Bangkok date, to compare with the YYYY-MM-DD values from the API
  const [today] = useState(() => new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10));

  const generatePm = async () => {
    const res = await generateDuePmTickets();
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    if (res.count === 0) {
      setToast(toastWarning('ไม่มีแผน PM ที่ถึงกำหนดในวันนี้'));
      return;
    }
    setPmPlans((prev) =>
      prev.map((plan) => {
        const created = res.created.find((c) => c.planId === plan.id);
        return created ? { ...plan, nextDue: created.nextDue } : plan;
      })
    );
    setToast(
      `สร้างใบงาน PM ${res.count} ใบงาน: ${res.created.map((c) => c.ticketNo).join(', ')}`
    );
    router.refresh();
  };

  const savePm = async () => {
    if (!pmAsset || !pmName.trim()) {
      setToast(toastWarning('กรุณาเลือกอุปกรณ์และกรอกชื่อแผน'));
      return;
    }
    const res = await createPmPlan({
      assetId: pmAsset,
      name: pmName,
      frequency: pmFrequency,
      nextDue: pmNextDue,
      checklist: pmChecklist,
    });
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setPmPlans((prev) => [res.item, ...prev]);
    setPmAsset('');
    setPmName('');
    setPmFrequency(30);
    setPmNextDue('');
    setPmChecklist('');
    setSheetOpen(false);
    setToast('บันทึกแผน PM เรียบร้อย');
    router.refresh();
  };

  const saveMachine = async () => {
    if (!assetCode.trim() || !assetName.trim()) {
      setToast(toastWarning('กรุณากรอกรหัสทรัพย์สินและชื่ออุปกรณ์'));
      return;
    }
    const res = await createAsset({
      code: assetCode,
      name: assetName,
      model: assetModel,
      serial: assetSerial,
      location: assetLocation,
      zone: assetZone,
      warrantyEnd,
    });
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setAssets((prev) => [res.item, ...prev]);
    setAssetCode('');
    setAssetName('');
    setAssetModel('');
    setAssetSerial('');
    setAssetLocation('');
    setAssetZone('');
    setWarrantyEnd('');
    setSheetOpen(false);
    setToast('บันทึกอุปกรณ์เรียบร้อย');
    router.refresh();
  };

  const saveMaster = async () => {
    if (!code.trim() || !name.trim()) {
      setToast(toastWarning('กรุณากรอกรหัสและชื่อข้อมูล'));
      return;
    }
    const res = await createMasterData({
      group,
      code,
      name,
      parentCode,
      order,
    });
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setItems((prev) => [res.item, ...prev]);
    setCode('');
    setName('');
    setParentCode('');
    setOrder(0);
    setSheetOpen(false);
    // So the new item is not hidden by a filter on another group
    setFilter(null);
    setListPage(0);
    setToast('บันทึกข้อมูลกลางเรียบร้อย');
    router.refresh();
  };

  const generatingPm = running === 'generatePm';
  const handleGeneratePm = () => runOnce('generatePm', generatePm);
  const handleSavePm = () => runOnce('pm', savePm);
  const handleSaveMachine = () => runOnce('machine', saveMachine);
  const handleSaveMaster = () => runOnce('master', saveMaster);

  const masterColumns: GridColDef<MasterDataItem>[] = [
    { field: 'group', headerName: 'หมวด', flex: 0.9, minWidth: 96 },
    {
      field: 'code',
      headerName: 'รหัส',
      flex: 0.85,
      minWidth: 128,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, fontSize: 13, color: MC_COLORS.greenDark }}>{row.code}</Typography>
      ),
    },
    { field: 'name', headerName: 'ชื่อ', flex: 1.6, minWidth: 180 },
    { field: 'parentCode', headerName: 'รหัสแม่', flex: 0.85, minWidth: 96 },
    { field: 'order', headerName: 'ลำดับ', flex: 0.6, minWidth: 72, align: 'right', headerAlign: 'right' },
  ];

  const assetColumns: GridColDef<SettingsAsset>[] = [
    {
      field: 'code',
      headerName: 'รหัส',
      flex: 0.8,
      minWidth: 110,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, fontSize: 13, color: MC_COLORS.greenDark }}>{row.code}</Typography>
      ),
    },
    { field: 'name', headerName: 'ชื่อ', flex: 1.5, minWidth: 170 },
    {
      field: 'model',
      headerName: 'รุ่น / S/N',
      flex: 1.2,
      minWidth: 160,
      renderCell: ({ row }) => [row.model, row.serial].filter(Boolean).join(' / ') || '-',
    },
    {
      field: 'location',
      headerName: 'สถานที่',
      flex: 1.2,
      minWidth: 160,
      cellClassName: 'mc-cell-wrap',
      renderCell: ({ row }) =>
        row.location ? `${row.location}${row.zone ? ` · ${row.zone}` : ''}` : row.zone || '-',
    },
    {
      field: 'warrantyEnd',
      headerName: 'ประกัน',
      flex: 0.85,
      minWidth: 105,
      renderCell: ({ row }) => fThaiDate(row.warrantyEnd) || '-',
    },
  ];

  const pmColumns: GridColDef<SettingsPmPlan>[] = [
    {
      field: 'asset',
      headerName: 'อุปกรณ์',
      flex: 1,
      minWidth: 130,
      cellClassName: 'mc-cell-wrap',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, fontSize: 13, lineHeight: 1.4, color: MC_COLORS.greenDark }}>{row.asset}</Typography>
      ),
    },
    { field: 'name', headerName: 'ชื่อแผน', flex: 1.4, minWidth: 160 },
    {
      field: 'frequency',
      headerName: 'ทุก',
      flex: 0.6,
      minWidth: 80,
      renderCell: ({ row }) => `${row.frequency} วัน`,
    },
    {
      field: 'nextDue',
      headerName: 'กำหนดถัดไป',
      flex: 0.85,
      minWidth: 110,
      renderCell: ({ row }) => fThaiDate(row.nextDue) || '-',
    },
    {
      field: 'checklist',
      headerName: 'Checklist',
      flex: 1.8,
      minWidth: 200,
      renderCell: ({ row }) => (
        <Typography
          title={row.checklist || '-'}
          sx={{
            fontSize: 13,
            lineHeight: 1.4,
            width: '100%',
            whiteSpace: 'normal',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {row.checklist || '-'}
        </Typography>
      ),
    },
  ];

  const auditRows = auditLogs.map((log, index) => ({ ...log, id: String(index) }));

  const auditColumns: GridColDef<AuditLogItem & { id: string }>[] = [
    {
      field: 'date',
      headerName: 'วันเวลา',
      flex: 0.9,
      minWidth: 105,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.date}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.time}</Typography>
        </Box>
      ),
    },
    {
      field: 'actor',
      headerName: 'ผู้ดำเนินการ',
      flex: 1,
      minWidth: 130,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 600, fontSize: 13.5 }}>{row.actor}</Typography>
      ),
    },
    { field: 'action', headerName: 'การกระทำ', flex: 0.9, minWidth: 176 },
    { field: 'data', headerName: 'ข้อมูล', flex: 1.4, minWidth: 180 },
    {
      field: 'detail',
      headerName: 'รายละเอียด',
      flex: 2,
      minWidth: 220,
      renderCell: ({ row }) => (
        <Typography
          title={row.detail}
          sx={{
            color: MC_COLORS.textSecondary,
            fontSize: 12.5,
            lineHeight: 1.4,
            width: '100%',
            whiteSpace: 'normal',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {row.detail}
        </Typography>
      ),
    },
  ];

  const changeTab = (key: SettingsTab) => {
    setTab(key);
    setSearch('');
    setFilter(null);
    setListPage(0);
  };

  const filters: string[] =
    tab === 'master'
      ? MASTER_GROUPS
      : tab === 'audit'
        ? auditGroupsIn(auditLogs.map((log) => log.action))
        : [];
  const filteredItems = items.filter((item) => !filter || item.group === filter);
  const filteredAuditRows = auditRows.filter((log) => !filter || auditGroupOf(log.action) === filter);

  const filterChips = filters.length > 0 && (
    <FilterChips
      key={tab}
      value={filter}
      options={[
        { key: null, label: 'ทั้งหมด' },
        ...filters.map((key, index) => ({
          key,
          label: key,
          colors: CHIP_COLORS[index % CHIP_COLORS.length],
        })),
      ]}
      onChange={(key) => {
        setFilter(key);
        setListPage(0);
      }}
    />
  );

  const tablePagination = {
    paginationModel: { page: listPage, pageSize: tablePageSize },
    onPaginationModelChange: (model: GridPaginationModel) => {
      setListPage(model.page);
      setTablePageSize(model.pageSize);
    },
  };

  const getPhoneCards = (): PhoneCard[] => {
    if (tab === 'master')
      return filteredItems.map((item) => ({
        id: item.id,
        badge: item.code,
        title: item.name,
        lines: [{ text: `${item.group} · รหัสแม่ ${item.parentCode || '-'} · ลำดับ ${item.order}` }],
      }));
    if (tab === 'machine')
      return assets.map((asset) => ({
        id: asset.id,
        badge: asset.code,
        title: asset.name,
        lines: [
          { text: `รุ่น ${asset.model || '-'} · S/N ${asset.serial || '-'}` },
          { icon: 'mc:pin', text: [asset.location, asset.zone].filter(Boolean).join(' · ') || '-' },
        ],
        status: asset.warrantyEnd
          ? asset.warrantyEnd < today
            ? { label: `หมดประกัน ${fThaiDate(asset.warrantyEnd)}`, tone: 'red' }
            : { label: `ประกันถึง ${fThaiDate(asset.warrantyEnd)}`, tone: 'green' }
          : undefined,
      }));
    if (tab === 'pm')
      return pmPlans.map((plan) => ({
        id: plan.id,
        badge: plan.asset,
        title: plan.name,
        lines: [
          { icon: 'mc:refresh', text: `ทุก ${plan.frequency} วัน · กำหนดถัดไป ${fThaiDate(plan.nextDue) || '-'}` },
          { text: plan.checklist },
        ],
        status: plan.nextDue && plan.nextDue <= today ? { label: 'ถึงกำหนดแล้ว', tone: 'red' } : undefined,
      }));
    return filteredAuditRows.map((log) => ({
      id: log.id,
      badge: auditActionLabel(log.action),
      aside: `${log.date} ${log.time}`,
      title: log.actor,
      lines: [{ text: log.data }, { text: log.detail }],
    }));
  };

  const renderPhoneList = () => {
    const query = search.trim().toLowerCase();
    const cards = getPhoneCards().filter((card) =>
      [card.badge, card.title, ...card.lines.map((line) => line.text)].join(' ').toLowerCase().includes(query)
    );
    const page = Math.min(listPage, Math.max(0, Math.ceil(cards.length / CARDS_PER_PAGE) - 1));
    const text = PHONE_TEXT[tab];

    return (
      <>
        <PhoneSearch
          placeholder={text.search}
          value={search}
          onChange={(value) => {
            setSearch(value);
            setListPage(0);
          }}
        />
        {text.add && (
          <Button
            fullWidth
            variant={tab === 'pm' ? 'outlined' : 'contained'}
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={() => setSheetOpen(true)}
            sx={{ ...(tab === 'pm' ? mcOutlinedBtnSx : mcPrimaryBtnSx), mb: 1.25, minHeight: 46 }}
          >
            {text.add}
          </Button>
        )}
        {filterChips}
        <Typography sx={{ mb: 1, fontSize: 12.5, color: MC_COLORS.textSecondary }}>{cards.length} รายการ</Typography>
        {cards.length === 0 && (
          <PhoneEmpty icon={query || filter ? 'mc:search' : 'mc:file'}>
            {query || filter ? 'ไม่พบข้อมูลที่ค้นหา' : 'ยังไม่มีข้อมูล'}
          </PhoneEmpty>
        )}
        <Stack spacing={1}>
          {cards.slice(page * CARDS_PER_PAGE, (page + 1) * CARDS_PER_PAGE).map((card) => (
            <Box key={card.id} sx={{ ...mcCardSx, p: 1.5 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                <Box
                  component="span"
                  sx={{
                    px: 1,
                    py: 0.3,
                    fontSize: 12.5,
                    fontWeight: 700,
                    borderRadius: '8px',
                    overflowWrap: 'anywhere',
                    color: MC_COLORS.greenText,
                    bgcolor: MC_COLORS.greenSoft,
                    border: `1px solid ${MC_COLORS.greenBorder}`,
                    ...(tab === 'audit' && {
                      borderRadius: 99,
                      borderColor: '#e2e8f0',
                      bgcolor: MC_COLORS.neutralSoft,
                      color: MC_COLORS.textSecondary,
                    }),
                  }}
                >
                  {card.badge}
                </Box>
                {card.aside && (
                  <Typography sx={{ flexShrink: 0, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                    {card.aside}
                  </Typography>
                )}
              </Stack>
              <Typography sx={{ mt: 0.75, fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>
                {card.title}
              </Typography>
              {card.lines.map(
                (line, index) =>
                  line.text && (
                    <Typography
                      key={index}
                      sx={{ fontSize: 13, color: MC_COLORS.textSecondary, whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}
                    >
                      {line.icon && (
                        <Iconify
                          width={15}
                          icon={line.icon}
                          sx={{ mr: 0.5, verticalAlign: '-3px', color: MC_COLORS.textMuted }}
                        />
                      )}
                      {line.text}
                    </Typography>
                  )
              )}
              {card.status && (
                <Box sx={{ mt: 0.75 }}>
                  <PhonePill tone={card.status.tone}>{card.status.label}</PhonePill>
                </Box>
              )}
            </Box>
          ))}
        </Stack>
        <PhonePager count={cards.length} page={page} perPage={CARDS_PER_PAGE} onChange={setListPage} />
      </>
    );
  };

  return (
    <McPageShell
      title="ข้อมูลระบบ"
      subtitle="ข้อมูลกลาง ทะเบียนอุปกรณ์ แผน PM และประวัติการใช้งาน"
    >
      {isPhone ? (
        <PhoneSegments value={tab} options={TABS} onChange={changeTab} />
      ) : (
        <PillTabs
          aria-label="เลือกหมวดตั้งค่า"
          value={tab}
          options={TABS}
          onChange={changeTab}
          sx={{ mb: 2.5 }}
        />
      )}

      {tab === 'master' && (
        <>
          <AddPanel phone={isPhone} open={sheetOpen} onClose={() => setSheetOpen(false)} title="เพิ่มข้อมูลกลาง">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>หมวด</Typography>
                <Select
                  fullWidth
                  size="small"
                  value={group}
                  onChange={(e) => {
                    setGroup(e.target.value as MasterDataItem['group']);
                    setParentCode('');
                  }}
                  sx={{ borderRadius: '10px' }}
                >
                  {MASTER_GROUPS.map((value) => (
                    <MenuItem key={value} value={value}>{value}</MenuItem>
                  ))}
                </Select>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>รหัส</Typography>
                <TextField fullWidth size="small" value={code} onChange={(e) => setCode(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อ</Typography>
                <TextField fullWidth size="small" value={name} onChange={(e) => setName(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>รหัสแม่</Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={parentCode}
                  onChange={(e) => setParentCode(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ลำดับ</Typography>
                <TextField fullWidth size="small" type="number" value={order} onChange={(e) => setOrder(Number(e.target.value) || 0)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Button fullWidth={isPhone} variant="contained" startIcon={isPhone && <Iconify icon="mc:check" />} disabled={running !== null} onClick={handleSaveMaster} sx={{ ...mcPrimaryBtnSx, minHeight: { xs: 46, sm: "auto" } }}>
                  {running === 'master' ? 'กำลังบันทึก...' : 'บันทึกข้อมูลกลาง'}
                </Button>
              </Grid>
            </Grid>
          </AddPanel>

          {!isPhone && (
          <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
            <Box sx={{ px: 2.5, pt: 2 }}>{filterChips}</Box>
            <DataGrid
              rows={filteredItems}
              columns={masterColumns}
              getRowId={(row) => row.id}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              rowHeight={52}
              columnHeaderHeight={44}
              pageSizeOptions={[10, 25, 50]}
              {...tablePagination}
              sx={mcDataGridSx}
              localeText={{ ...mcDataGridLocaleText, noRowsLabel: filter ? 'ไม่มีข้อมูลในหมวดนี้' : 'ยังไม่มีข้อมูล' }}
            />
          </Box>
          )}
        </>
      )}

      {tab === 'machine' && (
        <>
          <AddPanel phone={isPhone} open={sheetOpen} onClose={() => setSheetOpen(false)} title="เพิ่มทะเบียนอุปกรณ์">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>รหัสทรัพย์สิน</Typography>
                <TextField fullWidth size="small" value={assetCode} onChange={(e) => setAssetCode(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่ออุปกรณ์</Typography>
                <TextField fullWidth size="small" value={assetName} onChange={(e) => setAssetName(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>รุ่น</Typography>
                <TextField fullWidth size="small" value={assetModel} onChange={(e) => setAssetModel(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>Serial Number</Typography>
                <TextField fullWidth size="small" value={assetSerial} onChange={(e) => setAssetSerial(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>สถานที่</Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={assetLocation}
                  onChange={(e) => setAssetLocation(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>โซน</Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={assetZone}
                  onChange={(e) => setAssetZone(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>สิ้นสุดประกัน</Typography>
                <ThaiDatePicker
                  fullWidth
                  size="small"
                  clearable
                  value={warrantyEnd}
                  onChange={setWarrantyEnd}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Button fullWidth={isPhone} variant="contained" startIcon={isPhone && <Iconify icon="mc:check" />} disabled={running !== null} onClick={handleSaveMachine} sx={{ ...mcPrimaryBtnSx, minHeight: { xs: 46, sm: "auto" } }}>
                  {running === 'machine' ? 'กำลังบันทึก...' : 'บันทึกอุปกรณ์'}
                </Button>
              </Grid>
            </Grid>
          </AddPanel>

          {!isPhone && (
          <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
            <DataGrid
              rows={assets}
              columns={assetColumns}
              getRowId={(row) => row.id}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              rowHeight={52}
              columnHeaderHeight={44}
              pageSizeOptions={[10, 25, 50]}
              initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
              sx={mcDataGridSx}
              localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ยังไม่มีข้อมูล' }}
            />
          </Box>
          )}
        </>
      )}

      {tab === 'pm' && (
        <>
          {isPhone ? (
            <Stack
              direction="row"
              alignItems="center"
              spacing={1.25}
              sx={{
                p: 1.5,
                mb: 1.25,
                borderRadius: '15px',
                border: `1px solid ${MC_COLORS.yellowBorder}`,
                background: `linear-gradient(150deg, #fff9e6, ${MC_COLORS.yellowTint})`,
              }}
            >
              <PhoneIcon icon="mc:calendar" tone="yellow" />
              <Typography sx={{ flexGrow: 1, fontSize: 14, fontWeight: 800 }}>สร้างใบงาน PM ที่ถึงกำหนด</Typography>
              <Button
                variant="contained"
                disabled={running !== null}
                onClick={handleGeneratePm}
                sx={{ ...mcPrimaryBtnSx, px: 2, minHeight: 44, flexShrink: 0 }}
              >
                {generatingPm ? 'กำลังสร้าง...' : 'สร้างใบงาน'}
              </Button>
            </Stack>
          ) : (
          <Button
            fullWidth
            variant="contained"
            disabled={running !== null}
            onClick={handleGeneratePm}
            sx={{ ...mcPrimaryBtnSx, mb: 2, py: 1.25, fontSize: 14 }}
          >
            {generatingPm ? 'กำลังสร้างใบงาน PM...' : 'สร้างใบงาน PM ที่ถึงกำหนด'}
          </Button>
          )}

          <AddPanel phone={isPhone} open={sheetOpen} onClose={() => setSheetOpen(false)} title="เพิ่มแผน PM">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>อุปกรณ์</Typography>
                <Select
                  fullWidth
                  displayEmpty
                  size="small"
                  value={pmAsset}
                  onChange={(e) => setPmAsset(e.target.value)}
                  sx={{ borderRadius: '10px' }}
                >
                  <MenuItem value="">เลือกอุปกรณ์</MenuItem>
                  {assets.map((a) => (
                    <MenuItem key={a.id} value={a.id}>
                      {a.code} · {a.name}
                    </MenuItem>
                  ))}
                </Select>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ชื่อแผน</Typography>
                <TextField fullWidth size="small" value={pmName} onChange={(e) => setPmName(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ความถี่ (วัน)</Typography>
                <TextField fullWidth size="small" type="number" value={pmFrequency} onChange={(e) => setPmFrequency(Number(e.target.value) || 0)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>กำหนดครั้งถัดไป</Typography>
                <ThaiDatePicker
                  fullWidth
                  size="small"
                  value={pmNextDue}
                  onChange={setPmNextDue}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>Checklist</Typography>
                <TextField
                  fullWidth
                  multiline
                  rows={4}
                  value={pmChecklist}
                  onChange={(e) => setPmChecklist(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Button fullWidth={isPhone} variant="contained" startIcon={isPhone && <Iconify icon="mc:check" />} disabled={running !== null} onClick={handleSavePm} sx={{ ...mcPrimaryBtnSx, minHeight: { xs: 46, sm: "auto" } }}>
                  {running === 'pm' ? 'กำลังบันทึก...' : 'บันทึกแผน PM'}
                </Button>
              </Grid>
            </Grid>
          </AddPanel>

          {!isPhone && (
          <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
            <DataGrid
              rows={pmPlans}
              columns={pmColumns}
              getRowId={(row) => row.id}
              autoHeight
              disableRowSelectionOnClick
              showToolbar={false}
              rowHeight={62}
              columnHeaderHeight={44}
              pageSizeOptions={[10, 25, 50]}
              initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
              sx={mcDataGridSx}
              localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ยังไม่มีข้อมูล' }}
            />
          </Box>
          )}
        </>
      )}

      {tab === 'audit' && !isPhone && (
        <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
          <Box sx={{ px: 2.5, pt: 2 }}>{filterChips}</Box>
          <DataGrid
            rows={filteredAuditRows}
            columns={auditColumns}
            autoHeight
            disableRowSelectionOnClick
            showToolbar={false}
            rowHeight={62}
            columnHeaderHeight={44}
            pageSizeOptions={[10, 25, 50]}
            {...tablePagination}
            sx={mcDataGridSx}
            localeText={{ ...mcDataGridLocaleText, noRowsLabel: filter ? 'ไม่มีข้อมูลในหมวดนี้' : 'ยังไม่มีบันทึก Audit Log' }}
          />
        </Box>
      )}

      {isPhone && renderPhoneList()}

      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
