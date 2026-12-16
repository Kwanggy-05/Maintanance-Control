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

const AUDIT_LOGS = [
  { date: '16/12/2569', time: '09:19:16', actor: 'ธีรศักดิ์ บุญตาท้าว', action: 'account.login', data: 'user #5', detail: '-' },
  { date: '15/12/2569', time: '23:29:49', actor: 'ธีรศักดิ์ บุญตาท้าว', action: 'account.logout', data: 'user #5', detail: '-' },
  { date: '15/12/2569', time: '17:30:43', actor: 'จักรพรรดิ เพิ่มพูล', action: 'account.login_failed', data: 'user #7', detail: '{"locked":false}' },
  { date: '15/12/2569', time: '17:30:03', actor: 'จักรพรรดิ เพิ่มพูล', action: 'account.register', data: 'user #7', detail: '{"employeeId":"8868060202","accountStatus":"pending","source":"public"}' },
  { date: '15/12/2569', time: '17:28:46', actor: 'มาริสา มินิล', action: 'account.register', data: 'user #6', detail: '{"employeeId":"8868020702","accountStatus":"pending","source":"public"}' },
];

export function SettingsView() {
  const [tab, setTab] = useState<'master' | 'machine' | 'pm' | 'audit'>('master');
  const [items, setItems] = useState<MasterDataItem[]>(INITIAL_MASTER_DATA);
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
  const [assets, setAssets] = useState<
    { id: string; code: string; name: string; model: string; serial: string; location: string; warrantyEnd: string }[]
  >([]);
  const [pmAsset, setPmAsset] = useState('');
  const [pmName, setPmName] = useState('');
  const [pmFrequency, setPmFrequency] = useState(30);
  const [pmNextDue, setPmNextDue] = useState('');
  const [pmChecklist, setPmChecklist] = useState('');
  const [pmPlans, setPmPlans] = useState<
    { id: string; asset: string; name: string; frequency: number; nextDue: string; checklist: string }[]
  >([]);
  const [toast, setToast] = useState<string | null>(null);

  const handleSavePm = () => {
    if (!pmAsset || !pmName.trim()) {
      setToast('กรุณาเลือกอุปกรณ์และกรอกชื่อแผน');
      return;
    }
    setPmPlans((prev) => [
      {
        id: `PM-${Date.now()}`,
        asset: pmAsset,
        name: pmName.trim(),
        frequency: pmFrequency,
        nextDue: pmNextDue,
        checklist: pmChecklist.trim(),
      },
      ...prev,
    ]);
    setPmAsset('');
    setPmName('');
    setPmFrequency(30);
    setPmNextDue('');
    setPmChecklist('');
    setToast('บันทึกแผน PM เรียบร้อย');
  };

  const handleSaveMachine = () => {
    if (!assetCode.trim() || !assetName.trim()) {
      setToast('กรุณากรอกรหัสทรัพย์สินและชื่ออุปกรณ์');
      return;
    }
    setAssets((prev) => [
      {
        id: `AS-${Date.now()}`,
        code: assetCode.trim(),
        name: assetName.trim(),
        model: assetModel.trim(),
        serial: assetSerial.trim(),
        location: assetLocation.trim(),
        warrantyEnd,
      },
      ...prev,
    ]);
    setAssetCode('');
    setAssetName('');
    setAssetModel('');
    setAssetSerial('');
    setAssetLocation('');
    setAssetZone('');
    setWarrantyEnd('');
    setToast('บันทึกอุปกรณ์เรียบร้อย');
  };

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
                <TextField fullWidth size="small" value={assetLocation} onChange={(e) => setAssetLocation(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>โซน</Typography>
                <TextField fullWidth size="small" value={assetZone} onChange={(e) => setAssetZone(e.target.value)} sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }} />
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
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                    {['รหัส', 'ชื่อ', 'รุ่น / S/N', 'สถานที่', 'ประกัน'].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {assets.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} sx={{ color: MC_COLORS.textMuted }}>ยังไม่มีข้อมูล</TableCell>
                    </TableRow>
                  ) : (
                    assets.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{a.code}</TableCell>
                        <TableCell>{a.name}</TableCell>
                        <TableCell>{[a.model, a.serial].filter(Boolean).join(' / ') || '-'}</TableCell>
                        <TableCell>{a.location || '-'}</TableCell>
                        <TableCell>{a.warrantyEnd || '-'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </>
      )}

      {tab === 'pm' && (
        <>
          <Button
            fullWidth
            variant="contained"
            onClick={() => setToast('จำลองการสร้างใบงาน PM ที่ถึงกำหนด')}
            sx={{ ...mcPrimaryBtnSx, mb: 2, py: 1.25, fontSize: 14 }}
          >
            สร้างใบงาน PM ที่ถึงกำหนด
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
                  {MACHINE_RELIABILITY_DATA.map((m) => (
                    <MenuItem key={m.id} value={`${m.id} · ${m.name}`}>
                      {m.id} · {m.name}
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
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                    {['อุปกรณ์', 'ชื่อแผน', 'ทุก', 'กำหนดถัดไป', 'Checklist'].map((h) => (
                      <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>{h}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {pmPlans.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} sx={{ color: MC_COLORS.textMuted }}>ยังไม่มีข้อมูล</TableCell>
                    </TableRow>
                  ) : (
                    pmPlans.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{p.asset}</TableCell>
                        <TableCell>{p.name}</TableCell>
                        <TableCell>{p.frequency} วัน</TableCell>
                        <TableCell>{p.nextDue || '-'}</TableCell>
                        <TableCell>{p.checklist || '-'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        </>
      )}

      {tab === 'audit' && (
        <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: '#f8faf9' }}>
                  {['วันเวลา', 'ผู้ดำเนินการ', 'การกระทำ', 'ข้อมูล', 'รายละเอียด'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5, color: MC_COLORS.textSecondary, borderBottom: `1px solid ${MC_COLORS.cardBorder}` }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {AUDIT_LOGS.map((log, idx) => (
                  <TableRow key={idx}>
                    <TableCell sx={{ verticalAlign: 'top' }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{log.date}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{log.time}</Typography>
                    </TableCell>
                    <TableCell sx={{ verticalAlign: 'top', fontWeight: 600 }}>{log.actor}</TableCell>
                    <TableCell sx={{ verticalAlign: 'top' }}>{log.action}</TableCell>
                    <TableCell sx={{ verticalAlign: 'top' }}>{log.data}</TableCell>
                    <TableCell sx={{ verticalAlign: 'top', color: MC_COLORS.textSecondary, fontSize: 12.5 }}>{log.detail}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      )}

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
