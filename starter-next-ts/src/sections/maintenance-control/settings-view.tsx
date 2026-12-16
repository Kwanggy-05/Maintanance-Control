'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import TableRow from '@mui/material/TableRow';
import Snackbar from '@mui/material/Snackbar';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import { INITIAL_MASTER_DATA, MACHINE_RELIABILITY_DATA, type MasterDataItem } from './mock-data';
import { MC_COLORS, mcCardSx, mcPrimaryBtnSx } from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

export function SettingsView() {
  const [tab, setTab] = useState<'master' | 'machine' | 'pm' | 'audit'>('master');
  const [items, setItems] = useState<MasterDataItem[]>(INITIAL_MASTER_DATA);
  const [group, setGroup] = useState<MasterDataItem['group']>('สถานที่');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [parentCode, setParentCode] = useState('');
  const [order, setOrder] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const handleSave = () => {
    if (!code.trim() || !name.trim()) {
      setToast('กรุณากรอกรหัสและชื่อข้อมูล');
      return;
    }
    setItems((prev) => [
      { id: `MD-${Date.now()}`, group, code: code.trim(), name: name.trim(), parentCode: parentCode.trim() || '-', order },
      ...prev,
    ]);
    setCode('');
    setName('');
    setParentCode('');
    setToast('บันทึกข้อมูลกลางเรียบร้อย');
  };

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
                  onChange={(e) => setGroup(e.target.value as MasterDataItem['group'])}
                  sx={{ borderRadius: '10px' }}
                >
                  <MenuItem value="สถานที่">สถานที่</MenuItem>
                  <MenuItem value="ประเภทงาน">ประเภทงาน</MenuItem>
                  <MenuItem value="แผนก">แผนก</MenuItem>
                  <MenuItem value="สาเหตุการเสีย">สาเหตุการเสีย</MenuItem>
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
                <TextField fullWidth size="small" value={parentCode} onChange={(e) => setParentCode(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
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
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                    {['หมวด', 'รหัส', 'ชื่อ', 'รหัสแม่', 'ลำดับ'].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>{item.group}</TableCell>
                      <TableCell sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{item.code}</TableCell>
                      <TableCell>{item.name}</TableCell>
                      <TableCell>{item.parentCode}</TableCell>
                      <TableCell>{item.order}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </>
      )}

      {tab === 'machine' && (
        <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                  {['รหัส', 'ชื่ออุปกรณ์', 'สถานะการผูกข้อมูล', 'จำนวนครั้งเสีย'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {MACHINE_RELIABILITY_DATA.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell sx={{ fontWeight: 800 }}>{m.id}</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>{m.name}</TableCell>
                    <TableCell>{m.subtitle}</TableCell>
                    <TableCell>{m.breakdowns}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      {tab === 'pm' && (
        <Box sx={{ ...mcCardSx, p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>ตารางแผน PM ประจำเดือน</Typography>
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
            แสดงตัวอย่างรายการตรวจเช็กเชิงป้องกันจำลองสำหรับแต่ละเครื่องจักรในระบบ
          </Typography>
        </Box>
      )}

      {tab === 'audit' && (
        <Box sx={{ ...mcCardSx, p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>Audit Log</Typography>
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary }}>
            บันทึกประวัติการแก้ไขข้อมูลกลาง สิทธิ์ผู้ใช้งาน และการตั้งค่าระบบ (โหมด Mockup)
          </Typography>
        </Box>
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
