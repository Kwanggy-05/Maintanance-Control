'use client';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import Checkbox from '@mui/material/Checkbox';
import MenuItem from '@mui/material/MenuItem';
import TableRow from '@mui/material/TableRow';
import Snackbar from '@mui/material/Snackbar';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import TableContainer from '@mui/material/TableContainer';
import FormControlLabel from '@mui/material/FormControlLabel';

import { Iconify } from 'src/components/iconify';

import { INITIAL_MEMBERS, type MemberAccount } from './mock-data';
import { MC_COLORS, mcCardSx, mcOutlinedBtnSx, mcPrimaryBtnSx } from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

export function MembersView() {
  const [members, setMembers] = useState<MemberAccount[]>(INITIAL_MEMBERS);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      members.filter((m) => {
        const q = search.trim().toLowerCase();
        return (
          !q ||
          m.employeeCode.includes(q) ||
          m.fullName.toLowerCase().includes(q) ||
          m.nickname.toLowerCase().includes(q) ||
          m.department.toLowerCase().includes(q)
        );
      }),
    [members, search]
  );

  const onlineCount = members.filter((m) => m.online).length;

  const toggleRole = (id: string, role: keyof MemberAccount['roles']) => {
    setMembers((prev) =>
      prev.map((m) =>
        m.id === id ? { ...m, roles: { ...m.roles, [role]: !m.roles[role] } } : m
      )
    );
  };

  return (
    <McPageShell
      title="บัญชีสมาชิก"
      subtitle="ตรวจสอบและจัดการบัญชีผู้ใช้งานทั้งหมด"
    >
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1.5}
          sx={{ p: 2.5 }}
        >
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>บัญชีสมาชิก</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              เพิ่มบัญชีสมาชิกหรือบัญชีช่าง ตรวจสอบข้อมูล กำหนดสิทธิ์ และรีเซ็ตรหัสผ่าน
            </Typography>
          </Box>
          <Stack direction="row" spacing={1.25} alignItems="center">
            <Box sx={{ px: 1.5, py: 0.45, borderRadius: 99, bgcolor: '#e6f7ed', color: '#15803d', fontSize: 12, fontWeight: 700 }}>
              ● Online {onlineCount}
            </Box>
            <Box sx={{ px: 1.5, py: 0.45, borderRadius: 99, bgcolor: '#eef2f0', color: MC_COLORS.textSecondary, fontSize: 12, fontWeight: 700 }}>
              {members.length} บัญชี
            </Box>
            <Button
              variant="contained"
              startIcon={<Iconify icon="mingcute:add-line" width={18} />}
              onClick={() => setToast('โหมด Mockup: เปิดฟอร์มเพิ่มบัญชี')}
              sx={mcPrimaryBtnSx}
            >
              เพิ่มบัญชี
            </Button>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={1.5} sx={{ px: 2.5, pb: 2 }}>
          <TextField
            size="small"
            fullWidth
            placeholder="ค้นหารหัสพนักงาน ชื่อ ชื่อเล่น หรือแผนก"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#fbfcfb' } }}
          />
          <Button
            variant="outlined"
            startIcon={<Iconify icon="solar:restart-bold" width={16} />}
            onClick={() => setToast('อัปเดตสถานะออนไลน์เรียบร้อย')}
            sx={{ ...mcOutlinedBtnSx, whiteSpace: 'nowrap' }}
          >
            อัปเดตสถานะ
          </Button>
        </Stack>

        <TableContainer>
          <Table sx={{ minWidth: 1020 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: '#f3f6f4' }}>
                {['สถานะใช้งาน', 'สถานะบัญชี', 'รหัสพนักงาน', 'ชื่อผู้ใช้งาน', 'แผนก / ตำแหน่ง', 'เบอร์โทร', 'สิทธิ์ (เลือกได้หลายสิทธิ์)', 'จัดการ'].map((h) => (
                  <TableCell key={h} sx={{ fontWeight: 700, fontSize: 12.5 }}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((m) => (
                <TableRow key={m.id} sx={{ '& td': { verticalAlign: 'middle' } }}>
                  <TableCell>
                    <Typography variant="caption" sx={{ fontWeight: 800, color: m.online ? '#15803d' : MC_COLORS.textMuted }}>
                      ● {m.online ? 'Online' : 'Offline'}
                    </Typography>
                    <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textMuted, fontSize: 11 }}>
                      ล่าสุด {m.lastSeen}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Select
                      size="small"
                      value={m.accountStatus}
                      onChange={(e) =>
                        setMembers((prev) =>
                          prev.map((item) =>
                            item.id === m.id
                              ? { ...item, accountStatus: e.target.value as MemberAccount['accountStatus'] }
                              : item
                          )
                        )
                      }
                      sx={{ borderRadius: '10px', minWidth: 100 }}
                    >
                      <MenuItem value="ใช้งาน">ใช้งาน</MenuItem>
                      <MenuItem value="ระงับชั่วคราว">ระงับชั่วคราว</MenuItem>
                    </Select>
                  </TableCell>
                  <TableCell sx={{ fontWeight: 800 }}>{m.employeeCode}</TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{m.fullName}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>ชื่อเล่น {m.nickname}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{m.department}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, display: 'block' }}>{m.position}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{m.section}</Typography>
                  </TableCell>
                  <TableCell>{m.phone}</TableCell>
                  <TableCell>
                    <Stack spacing={0}>
                      {[
                        { key: 'reporter', label: 'ผู้แจ้งซ่อม' },
                        { key: 'technician', label: 'ช่างผู้ซ่อม' },
                        { key: 'supervisor', label: 'Supervisor' },
                        { key: 'admin', label: 'Admin' },
                      ].map((role) => (
                        <FormControlLabel
                          key={role.key}
                          sx={{ my: -0.4 }}
                          control={
                            <Checkbox
                              size="small"
                              checked={m.roles[role.key as keyof MemberAccount['roles']]}
                              onChange={() => toggleRole(m.id, role.key as keyof MemberAccount['roles'])}
                              sx={{ '&.Mui-checked': { color: MC_COLORS.greenPrimary } }}
                            />
                          }
                          label={<Typography variant="caption" sx={{ fontWeight: 600 }}>{role.label}</Typography>}
                        />
                      ))}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" variant="outlined" onClick={() => setToast(`แก้ไขข้อมูล ${m.fullName}`)} sx={{ ...mcOutlinedBtnSx, px: 1.5, py: 0.5, fontSize: 12 }}>
                        แก้ไขข้อมูล
                      </Button>
                      <Button
                        size="small"
                        onClick={() => setToast(`จำลองรีเซ็ตรหัสผ่านของ ${m.fullName}`)}
                        sx={{
                          bgcolor: MC_COLORS.yellowSoft,
                          border: `1px solid ${MC_COLORS.yellowBorder}`,
                          color: MC_COLORS.yellowText,
                          fontWeight: 700,
                          borderRadius: '10px',
                          px: 1.5,
                          py: 0.5,
                          fontSize: 12,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        รีเซ็ตรหัสผ่าน
                      </Button>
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
