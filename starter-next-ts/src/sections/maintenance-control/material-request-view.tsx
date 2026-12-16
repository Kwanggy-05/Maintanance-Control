'use client';

import { useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import TableRow from '@mui/material/TableRow';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';

import {
  CURRENT_USER,
  INITIAL_MATERIAL_REQUESTS,
  INITIAL_SPARE_PARTS,
  INITIAL_TICKETS,
  type MaterialRequestItem,
} from './mock-data';
import { MC_COLORS, mcCardSx, mcPrimaryBtnSx } from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

export function MaterialRequestView() {
  const [requests, setRequests] = useState<MaterialRequestItem[]>(INITIAL_MATERIAL_REQUESTS);
  const [jobId, setJobId] = useState('');
  const [partId, setPartId] = useState('');
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const handleCreate = () => {
    const part = INITIAL_SPARE_PARTS.find((p) => p.id === partId) ?? INITIAL_SPARE_PARTS[0];
    const newItem: MaterialRequestItem = {
      id: `MR-2612-0${requests.length + 13}`,
      jobId: jobId || INITIAL_TICKETS[0].id,
      partCode: part.code,
      partName: part.name,
      qty: Math.max(1, qty),
      unit: part.unit,
      requester: CURRENT_USER.name,
      status: 'รออนุมัติ',
      erpDocNo: '-',
      createdAt: '15/12/2569 23:05',
      note: note.trim() || '-',
    };
    setRequests((prev) => [newItem, ...prev]);
    setNote('');
    setQty(1);
    setToast(`สร้างรายการขอเบิก ${newItem.id} เรียบร้อยแล้ว`);
  };

  return (
    <McPageShell
      title="Material Request / ERP Approval"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* Form card matching 19.png */}
      <Box sx={{ ...mcCardSx, p: 3, mb: 2.5 }}>
        <Grid container spacing={2} alignItems="flex-end">
          <Grid size={{ xs: 12, lg: 2.6 }}>
            <Typography sx={{ fontSize: 11, fontWeight: 800, color: MC_COLORS.greenText, letterSpacing: '0.06em' }}>
              MATERIAL REQUEST
            </Typography>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, mt: 0.25 }}>
              ขอเบิกอะไหล่ผ่าน ERP
            </Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ผูกเลข Job กับรหัสวัสดุและเอกสารเบิก เพื่อ Audit ย้อนหลัง
            </Typography>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 2.2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>Job</Typography>
            <Select
              fullWidth
              size="small"
              displayEmpty
              value={jobId}
              onChange={(e) => setJobId(e.target.value)}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="">เลือก Job</MenuItem>
              {INITIAL_TICKETS.slice(0, 6).map((t) => (
                <MenuItem key={t.id} value={t.id}>{t.id}</MenuItem>
              ))}
            </Select>
          </Grid>

          <Grid size={{ xs: 12, sm: 6, lg: 2.2 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>อะไหล่</Typography>
            <Select
              fullWidth
              size="small"
              displayEmpty
              value={partId}
              onChange={(e) => setPartId(e.target.value)}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="">เลือกอะไหล่</MenuItem>
              {INITIAL_SPARE_PARTS.map((p) => (
                <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>
              ))}
            </Select>
          </Grid>

          <Grid size={{ xs: 6, lg: 1.1 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>จำนวน</Typography>
            <TextField
              fullWidth
              size="small"
              type="number"
              value={qty}
              onChange={(e) => setQty(Number(e.target.value) || 1)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
          </Grid>

          <Grid size={{ xs: 6, lg: 1.9 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>หมายเหตุ</Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="เหตุผลหรือรายละเอียด"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px' } }}
            />
          </Grid>

          <Grid size={{ xs: 12, lg: 2 }}>
            <Button fullWidth variant="contained" onClick={handleCreate} sx={{ ...mcPrimaryBtnSx, py: 1.1 }}>
              สร้างรายการขอเบิก
            </Button>
          </Grid>
        </Grid>
      </Box>

      {/* Request table matching 19.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Box sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            รายการขอเบิกและอนุมัติ
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            Request → Approval → ERP Issue → บันทึกกลับเข้า Job
          </Typography>
        </Box>

        <TableContainer>
          <Table sx={{ minWidth: 880 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                {['เลขที่', 'Job', 'อะไหล่ / ERP', 'จำนวน', 'ผู้ขอ', 'สถานะ', 'ERP Document', 'ดำเนินการ'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {requests.map((r) => (
                <TableRow key={r.id}>
                  <TableCell sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>{r.id}</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>{r.jobId}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.partName}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{r.partCode}</Typography>
                  </TableCell>
                  <TableCell>{r.qty} {r.unit}</TableCell>
                  <TableCell>{r.requester}</TableCell>
                  <TableCell>
                    <Box
                      sx={{
                        display: 'inline-block',
                        px: 1.25,
                        py: 0.3,
                        borderRadius: 99,
                        fontSize: 11.5,
                        fontWeight: 700,
                        bgcolor: r.status === 'อนุมัติแล้ว' ? '#dcfce7' : '#fef3c7',
                        color: r.status === 'อนุมัติแล้ว' ? '#15803d' : '#92400e',
                      }}
                    >
                      {r.status}
                    </Box>
                  </TableCell>
                  <TableCell>{r.erpDocNo}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1}>
                      {r.status === 'รออนุมัติ' && (
                        <Button
                          size="small"
                          onClick={() =>
                            setRequests((prev) =>
                              prev.map((item) =>
                                item.id === r.id
                                  ? { ...item, status: 'อนุมัติแล้ว', erpDocNo: `ERP-IS-${88250}` }
                                  : item
                              )
                            )
                          }
                          sx={{ bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontWeight: 700, borderRadius: '8px' }}
                        >
                          อนุมัติ
                        </Button>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
