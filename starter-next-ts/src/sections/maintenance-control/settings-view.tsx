'use client';

import type { MasterDataItem } from './mock-data';
import type { AuditLogItem, SettingsAsset, SettingsPmPlan } from './server-data';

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

import { McPageShell } from './components/mc-shell';
import { mcCardSx, MC_COLORS, mcPrimaryBtnSx } from './theme';
import { createAsset, createPmPlan, createMasterData, generateDuePmTickets } from './actions';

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
  const [tab, setTab] = useState<'master' | 'machine' | 'pm' | 'audit'>('master');
  const [items, setItems] = useState<MasterDataItem[]>(initialMasterData);
  const [group, setGroup] = useState<MasterDataItem['group']>('สถานที่');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState('');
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

  const locationOptions = items.filter((item) => item.group === 'สถานที่');
  const zoneOptions = items.filter((item) => item.group === 'โซน');
  const parentOptions = items.filter((item) => item.group === group);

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
      locationId: assetLocation,
      zoneId: assetZone,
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
      parentId,
      order,
    });
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setItems((prev) => [res.item, ...prev]);
    setCode('');
    setName('');
    setParentId('');
    setOrder(0);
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
                  onChange={(e) => {
                    setGroup(e.target.value as MasterDataItem['group']);
                    setParentId('');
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
                  <MenuItem value="ส่วนงาน">ส่วนงาน</MenuItem>
                  <MenuItem value="กลุ่ม Breakdown">กลุ่ม Breakdown</MenuItem>
                  <MenuItem value="ประเภทอะไหล่">ประเภทอะไหล่</MenuItem>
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
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>รายการแม่ (เลือกจาก master data)</Typography>
                <Select
                  fullWidth
                  size="small"
                  displayEmpty
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  sx={{ borderRadius: '10px' }}
                >
                  <MenuItem value="">- ไม่มีรายการแม่ -</MenuItem>
                  {parentOptions.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.code} · {item.name}
                    </MenuItem>
                  ))}
                </Select>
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
                <Select
                  fullWidth
                  size="small"
                  displayEmpty
                  value={assetLocation}
                  onChange={(e) => setAssetLocation(e.target.value)}
                  sx={{ borderRadius: '10px' }}
                >
                  <MenuItem value="">ไม่ระบุสถานที่</MenuItem>
                  {locationOptions.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </Select>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>โซน</Typography>
                <Select
                  fullWidth
                  size="small"
                  displayEmpty
                  value={assetZone}
                  onChange={(e) => setAssetZone(e.target.value)}
                  sx={{ borderRadius: '10px' }}
                >
                  <MenuItem value="">ไม่ระบุโซน</MenuItem>
                  {zoneOptions.map((item) => (
                    <MenuItem key={item.id} value={item.id}>
                      {item.name}
                    </MenuItem>
                  ))}
                </Select>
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
                        <TableCell>
                          {a.location ? `${a.location}${a.zone ? ` · ${a.zone}` : ''}` : a.zone || '-'}
                        </TableCell>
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
                {auditLogs.map((log, idx) => (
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
