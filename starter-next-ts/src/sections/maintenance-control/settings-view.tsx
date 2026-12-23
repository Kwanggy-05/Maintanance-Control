'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { MasterDataItem } from './mock-data';
import type { AuditLogItem, SettingsAsset, SettingsPmPlan } from './types';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import { DataGrid } from '@mui/x-data-grid';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { McPageShell } from './components/mc-shell';
import { createAsset, createPmPlan, createMasterData, generateDuePmTickets } from './api-client';
import {
  mcCardSx,
  MC_COLORS,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcDataGridLocaleText,
} from './theme';

// ----------------------------------------------------------------------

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
  const [tab, setTab] = useState<'master' | 'machine' | 'pm' | 'audit'>('master');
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
  const [toast, setToast] = useState<string | null>(null);
  const [generatingPm, setGeneratingPm] = useState(false);

  const handleGeneratePm = async () => {
    if (generatingPm) return;
    setGeneratingPm(true);
    const res = await generateDuePmTickets();
    setGeneratingPm(false);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    if (res.count === 0) {
      setToast('ไม่มีแผน PM ที่ถึงกำหนดในวันนี้');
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

  const handleSavePm = async () => {
    if (!pmAsset || !pmName.trim()) {
      setToast('กรุณาเลือกอุปกรณ์และกรอกชื่อแผน');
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
      setToast(res.error);
      return;
    }
    setPmPlans((prev) => [res.item, ...prev]);
    setPmAsset('');
    setPmName('');
    setPmFrequency(30);
    setPmNextDue('');
    setPmChecklist('');
    setToast('บันทึกแผน PM เรียบร้อย');
    router.refresh();
  };

  const handleSaveMachine = async () => {
    if (!assetCode.trim() || !assetName.trim()) {
      setToast('กรุณากรอกรหัสทรัพย์สินและชื่ออุปกรณ์');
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
      setToast(res.error);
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
    setToast('บันทึกอุปกรณ์เรียบร้อย');
    router.refresh();
  };

  const handleSave = async () => {
    if (!code.trim() || !name.trim()) {
      setToast('กรุณากรอกรหัสและชื่อข้อมูล');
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
      setToast(res.error);
      return;
    }
    setItems((prev) => [res.item, ...prev]);
    setCode('');
    setName('');
    setParentCode('');
    setOrder(0);
    setToast('บันทึกข้อมูลกลางเรียบร้อย');
    router.refresh();
  };

  const masterColumns: GridColDef<MasterDataItem>[] = [
    { field: 'group', headerName: 'หมวด', flex: 0.9, minWidth: 96 },
    {
      field: 'code',
      headerName: 'รหัส',
      flex: 0.85,
      minWidth: 100,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{row.code}</Typography>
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
        <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{row.code}</Typography>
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
      renderCell: ({ row }) =>
        row.location ? `${row.location}${row.zone ? ` · ${row.zone}` : ''}` : row.zone || '-',
    },
    {
      field: 'warrantyEnd',
      headerName: 'ประกัน',
      flex: 0.85,
      minWidth: 105,
      renderCell: ({ row }) => row.warrantyEnd || '-',
    },
  ];

  const pmColumns: GridColDef<SettingsPmPlan>[] = [
    {
      field: 'asset',
      headerName: 'อุปกรณ์',
      flex: 1,
      minWidth: 110,
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{row.asset}</Typography>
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
      renderCell: ({ row }) => row.nextDue || '-',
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
    { field: 'action', headerName: 'การกระทำ', flex: 0.9, minWidth: 130 },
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

  return (
    <McPageShell
      title="ตั้งค่าระบบ"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* 4 Pill Tabs matching 25.png */}
      <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
        {[
          { key: 'master', label: 'ข้อมูลกลาง' },
          { key: 'machine', label: 'ทะเบียนอุปกรณ์' },
          { key: 'pm', label: 'แผน PM' },
          { key: 'audit', label: 'Audit Log' },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <Grid key={t.key} size={{ xs: 6, md: 4 }}>
              <Box
                onClick={() => setTab(t.key as 'master' | 'machine' | 'pm' | 'audit')}
                sx={{
                  px: 2.5,
                  py: 1.75,
                  borderRadius: '14px',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: 14,
                  bgcolor: active ? '#fffdf5' : '#ffffff',
                  border: active ? `1.5px solid ${MC_COLORS.yellowPrimary}` : `1px solid ${MC_COLORS.cardBorder}`,
                  color: MC_COLORS.textPrimary,
                }}
              >
                {t.label}
              </Box>
            </Grid>
          );
        })}
      </Grid>

      {tab === 'master' && (
        <>
          <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2 }}>เพิ่มข้อมูลกลาง</Typography>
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
                  <MenuItem value="สถานที่">สถานที่</MenuItem>
                  <MenuItem value="โซน">โซน</MenuItem>
                  <MenuItem value="ประเภทงาน">ประเภทงาน</MenuItem>
                  <MenuItem value="หัวข้องาน">หัวข้องาน</MenuItem>
                  <MenuItem value="หน่วยนับ">หน่วยนับ</MenuItem>
                  <MenuItem value="แผนก">แผนก</MenuItem>
                  <MenuItem value="ตำแหน่ง">ตำแหน่ง</MenuItem>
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
                <Button variant="contained" onClick={handleSave} sx={mcPrimaryBtnSx}>
                  บันทึกข้อมูลกลาง
                </Button>
              </Grid>
            </Grid>
          </Box>

          <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
            <DataGrid
              rows={items}
              columns={masterColumns}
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
        </>
      )}

      {tab === 'machine' && (
        <>
          <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2 }}>เพิ่มทะเบียนอุปกรณ์</Typography>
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
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  value={warrantyEnd}
                  onChange={(e) => setWarrantyEnd(e.target.value)}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
                />
              </Grid>
              <Grid size={{ xs: 12 }}>
                <Button variant="contained" onClick={handleSaveMachine} sx={mcPrimaryBtnSx}>
                  บันทึกอุปกรณ์
                </Button>
              </Grid>
            </Grid>
          </Box>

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
        </>
      )}

      {tab === 'pm' && (
        <>
          <Button
            fullWidth
            variant="contained"
            disabled={generatingPm}
            onClick={handleGeneratePm}
            sx={{ ...mcPrimaryBtnSx, mb: 2, py: 1.25, fontSize: 14 }}
          >
            {generatingPm ? 'กำลังสร้างใบงาน PM...' : 'สร้างใบงาน PM ที่ถึงกำหนด'}
          </Button>

          <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 2 }}>เพิ่มแผน PM</Typography>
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
                <TextField
                  fullWidth
                  size="small"
                  type="date"
                  value={pmNextDue}
                  onChange={(e) => setPmNextDue(e.target.value)}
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
                <Button variant="contained" onClick={handleSavePm} sx={mcPrimaryBtnSx}>
                  บันทึกแผน PM
                </Button>
              </Grid>
            </Grid>
          </Box>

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
        </>
      )}

      {tab === 'audit' && (
        <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
          <DataGrid
            rows={auditRows}
            columns={auditColumns}
            autoHeight
            disableRowSelectionOnClick
            showToolbar={false}
            rowHeight={62}
            columnHeaderHeight={44}
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
            sx={mcDataGridSx}
            localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ยังไม่มีบันทึก Audit Log' }}
          />
        </Box>
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
