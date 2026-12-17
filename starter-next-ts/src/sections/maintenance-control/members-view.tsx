'use client';

import type { MemberAccount } from './mock-data';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import Dialog from '@mui/material/Dialog';
import Checkbox from '@mui/material/Checkbox';
import MenuItem from '@mui/material/MenuItem';
import TableRow from '@mui/material/TableRow';
import Snackbar from '@mui/material/Snackbar';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TableContainer from '@mui/material/TableContainer';
import FormControlLabel from '@mui/material/FormControlLabel';

import { Iconify } from 'src/components/iconify';

import { McPageShell } from './components/mc-shell';
import { mcCardSx, MC_COLORS, mcPrimaryBtnSx, mcOutlinedBtnSx } from './theme';
import {
  createMember,
  updateMember,
  updateMemberRole,
  resetMemberPassword,
  refreshOnlineStatuses,
  updateMemberAccountStatus,
} from './actions';

// ----------------------------------------------------------------------

type MemberSectionOption = { id: string; code: string; name: string };

type MemberAccountType = 'member' | 'technician';

type MemberFormState = {
  accountType: MemberAccountType;
  employeeCode: string;
  firstName: string;
  lastName: string;
  nickname: string;
  department: string;
  position: string;
  sectionId: string;
  phone: string;
  password: string;
};

const ROLE_OPTIONS: { key: keyof MemberAccount['roles']; label: string }[] = [
  { key: 'reporter', label: 'ผู้แจ้งซ่อม' },
  { key: 'technician', label: 'ช่างผู้ซ่อม' },
  { key: 'supervisor', label: 'Supervisor' },
  { key: 'admin', label: 'Admin' },
];

const ACCOUNT_TYPE_OPTIONS: { key: MemberAccountType; title: string; description: string }[] = [
  {
    key: 'member',
    title: 'บัญชีสมาชิก',
    description: 'ติดตามข้อมูลและใช้งานในสิทธิ์ผู้แจ้งซ่อม',
  },
  {
    key: 'technician',
    title: 'บัญชีช่าง',
    description: 'รับงาน จับเวลาสถานะ และปิดงานซ่อมได้',
  },
];

const memberInputSx = {
  '& .MuiOutlinedInput-root': { borderRadius: '10px' },
};

function emptyMemberForm(): MemberFormState {
  return {
    accountType: 'member',
    employeeCode: '',
    firstName: '',
    lastName: '',
    nickname: '',
    department: '',
    position: '',
    sectionId: '',
    phone: '',
    password: '',
  };
}

function formFromMember(member: MemberAccount, sections: MemberSectionOption[]): MemberFormState {
  const section = sections.find((item) => item.name === member.section);
  const [firstName = '', ...rest] = member.fullName.trim().split(/\s+/);
  return {
    accountType: 'member',
    employeeCode: member.employeeCode,
    firstName,
    lastName: rest.join(' '),
    nickname: member.nickname,
    department: member.department,
    position: member.position,
    sectionId: section?.id ?? '',
    phone: member.phone,
    password: '',
  };
}

function validatePassword(password: string) {
  if (password.length < 8) return 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
  if (
    !/[A-Z]/.test(password) ||
    !/[a-z]/.test(password) ||
    !/[0-9]/.test(password) ||
    !/[^A-Za-z0-9]/.test(password)
  ) {
    return 'รหัสผ่านต้องประกอบด้วย A-Z, a-z, ตัวเลข และอักขระพิเศษ';
  }
  return null;
}

function validatePhone(phone: string) {
  if (!phone) return null;
  const digits = phone.replace(/[^0-9]/g, '');
  return digits.length === 10 || (digits.length >= 3 && digits.length <= 6)
    ? null
    : 'เบอร์โทรต้องเป็นเบอร์มือถือ 10 หลัก หรือเบอร์ภายใน 3-6 หลัก';
}

export function MembersView({
  initialMembers,
  sections,
}: {
  initialMembers: MemberAccount[];
  sections: MemberSectionOption[];
}) {
  const [members, setMembers] = useState<MemberAccount[]>(initialMembers);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [resetResult, setResetResult] = useState<{ name: string; password: string } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MemberFormState>(emptyMemberForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  const toggleRole = async (id: string, role: keyof MemberAccount['roles']) => {
    const current = members.find((m) => m.id === id);
    if (!current) return;
    const nextValue = !current.roles[role];
    const res = await updateMemberRole(id, role, nextValue);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, roles: { ...m.roles, [role]: nextValue } } : m))
    );
  };

  const handleResetPassword = async (member: MemberAccount) => {
    const res = await resetMemberPassword(member.id);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setResetResult({ name: res.memberName, password: res.tempPassword });
    setToast(`รีเซ็ตรหัสผ่านของ ${member.fullName} เรียบร้อยแล้ว`);
  };

  const handleStatusChange = async (id: string, status: MemberAccount['accountStatus']) => {
    const res = await updateMemberAccountStatus(id, status);
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setMembers((prev) => prev.map((item) => (item.id === id ? { ...item, accountStatus: status } : item)));
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyMemberForm());
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (member: MemberAccount) => {
    setEditingId(member.id);
    setForm(formFromMember(member, sections));
    setFormError(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    if (saving) return;
    setFormOpen(false);
    setFormError(null);
  };

  const setField = <K extends keyof MemberFormState>(key: K, value: MemberFormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async () => {
    setFormError(null);
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    if (!form.employeeCode.trim()) {
      setFormError('กรุณากรอกรหัสพนักงาน');
      return;
    }
    if (!firstName || !lastName) {
      setFormError('กรุณากรอกชื่อและนามสกุล');
      return;
    }
    const phoneError = validatePhone(form.phone.trim());
    if (phoneError) {
      setFormError(phoneError);
      return;
    }
    if (!editingId) {
      const passwordError = validatePassword(form.password.trim());
      if (passwordError) {
        setFormError(passwordError);
        return;
      }
    }

    const payload = {
      employeeCode: form.employeeCode,
      fullName: [firstName, lastName].filter(Boolean).join(' '),
      nickname: form.nickname,
      department: form.department,
      position: form.position,
      sectionId: form.sectionId,
      phone: form.phone,
      password: form.password,
      roles: form.accountType === 'technician' ? { technician: true } : { reporter: true },
    };

    setSaving(true);
    try {
      if (editingId) {
        const res = await updateMember(editingId, payload);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
        setMembers((prev) => prev.map((m) => (m.id === editingId ? { ...m, ...res.member } : m)));
        setFormOpen(false);
        setToast(`บันทึกข้อมูลของ ${res.member.fullName} เรียบร้อยแล้ว`);
      } else {
        const res = await createMember(payload);
        if (!res.ok) {
          setFormError(res.error);
          return;
        }
        setMembers((prev) =>
          [...prev, res.member].sort((a, b) => a.employeeCode.localeCompare(b.employeeCode))
        );
        setFormOpen(false);
        setToast(`เพิ่มบัญชีของ ${res.member.fullName} เรียบร้อยแล้ว`);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshOnline = async () => {
    const res = await refreshOnlineStatuses();
    if (!res.ok) {
      setToast(res.error);
      return;
    }
    setMembers(res.members);
    setToast('อัปเดตสถานะออนไลน์เรียบร้อย');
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
              onClick={openCreate}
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
            onClick={handleRefreshOnline}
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
                      onChange={(e) => handleStatusChange(m.id, e.target.value as MemberAccount['accountStatus'])}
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
                      {ROLE_OPTIONS.map((role) => (
                        <FormControlLabel
                          key={role.key}
                          sx={{ my: -0.4 }}
                          control={
                            <Checkbox
                              size="small"
                              checked={m.roles[role.key]}
                              onChange={() => toggleRole(m.id, role.key)}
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
                      <Button size="small" variant="outlined" onClick={() => openEdit(m)} sx={{ ...mcOutlinedBtnSx, px: 1.5, py: 0.5, fontSize: 12 }}>
                        แก้ไขข้อมูล
                      </Button>
                      <Button
                        size="small"
                        onClick={() => handleResetPassword(m)}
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

      <Dialog open={formOpen} onClose={closeForm} maxWidth="md" fullWidth>
        <DialogTitle sx={{ position: 'relative', pb: 1, pr: 6 }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            {editingId ? 'แก้ไขข้อมูลสมาชิก' : 'เพิ่มบัญชีใหม่'}
          </Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
            {editingId
              ? 'แก้ไขข้อมูลส่วนตัวและข้อมูลติดต่อของผู้ใช้งาน'
              : 'เลือกประเภทบัญชีและกำหนดรหัสผ่านเริ่มต้นให้ผู้ใช้งาน'}
          </Typography>
          <IconButton
            aria-label="ปิด"
            onClick={closeForm}
            disabled={saving}
            sx={{ position: 'absolute', top: 12, right: 12 }}
          >
            <Iconify icon="mingcute:close-line" width={20} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {formError && <Alert severity="error">{formError}</Alert>}

            {!editingId && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                {ACCOUNT_TYPE_OPTIONS.map((option) => {
                  const selected = form.accountType === option.key;
                  return (
                    <Box
                      key={option.key}
                      component="button"
                      type="button"
                      onClick={() => setField('accountType', option.key)}
                      sx={{
                        flex: 1,
                        textAlign: 'left',
                        cursor: 'pointer',
                        font: 'inherit',
                        p: 1.75,
                        borderRadius: '12px',
                        border: `1.5px solid ${selected ? MC_COLORS.greenMid : MC_COLORS.cardBorder}`,
                        bgcolor: selected ? '#f0faf4' : '#ffffff',
                        '&:hover': { borderColor: MC_COLORS.greenMid },
                      }}
                    >
                      <Typography variant="subtitle2" sx={{ fontWeight: 800, color: MC_COLORS.textPrimary }}>
                        {option.title}
                      </Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
                        {option.description}
                      </Typography>
                    </Box>
                  );
                })}
              </Stack>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                label="รหัสพนักงาน"
                placeholder="เช่น 65001234"
                size="small"
                fullWidth
                value={form.employeeCode}
                onChange={(e) => setField('employeeCode', e.target.value)}
                sx={memberInputSx}
              />
              <TextField
                label="เบอร์โทร"
                placeholder="0812345678 หรือ 1234"
                helperText="เบอร์มือถือ 10 หลัก หรือเบอร์ภายใน 3-6 หลัก"
                size="small"
                fullWidth
                value={form.phone}
                onChange={(e) => setField('phone', e.target.value)}
                sx={memberInputSx}
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                label="ชื่อ"
                size="small"
                fullWidth
                value={form.firstName}
                onChange={(e) => setField('firstName', e.target.value)}
                sx={memberInputSx}
              />
              <TextField
                label="นามสกุล"
                size="small"
                fullWidth
                value={form.lastName}
                onChange={(e) => setField('lastName', e.target.value)}
                sx={memberInputSx}
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                label="ชื่อเล่น"
                size="small"
                fullWidth
                value={form.nickname}
                onChange={(e) => setField('nickname', e.target.value)}
                sx={memberInputSx}
              />
              <TextField
                label="แผนก"
                placeholder="เช่น ASRS"
                size="small"
                fullWidth
                value={form.department}
                onChange={(e) => setField('department', e.target.value)}
                sx={memberInputSx}
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
                  ส่วนงาน
                </Typography>
                <Select
                  size="small"
                  fullWidth
                  displayEmpty
                  value={form.sectionId}
                  onChange={(e) => setField('sectionId', e.target.value)}
                  sx={{ borderRadius: '10px' }}
                >
                  <MenuItem value="">ไม่ระบุ</MenuItem>
                  {sections.map((section) => (
                    <MenuItem key={section.id} value={section.id}>
                      {section.name}
                    </MenuItem>
                  ))}
                </Select>
              </Box>
              <TextField
                label="ตำแหน่ง"
                placeholder="เช่น Technician"
                size="small"
                fullWidth
                value={form.position}
                onChange={(e) => setField('position', e.target.value)}
                sx={{ ...memberInputSx, flex: 1 }}
              />
            </Stack>

            {!editingId && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  label="รหัสผ่านเริ่มต้น"
                  placeholder="อย่างน้อย 8 ตัวอักษร"
                  helperText="ต้องมี A-Z, a-z, ตัวเลข และอักขระพิเศษ"
                  size="small"
                  fullWidth
                  value={form.password}
                  onChange={(e) => setField('password', e.target.value)}
                  sx={{ ...memberInputSx, flex: 1 }}
                />
                <Box sx={{ flex: 1, display: { xs: 'none', sm: 'block' } }} />
              </Stack>
            )}

            {!editingId && (
              <Box
                sx={{
                  px: 2,
                  py: 1.25,
                  borderRadius: '10px',
                  bgcolor: MC_COLORS.greenSoft,
                  color: MC_COLORS.greenText,
                  fontSize: 13,
                  fontWeight: 600,
                }}
              >
                บัญชีที่เพิ่มจากหน้านี้จะอนุมัติและเปิดใช้งานทันที
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 0 }}>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={saving}
            sx={{ ...mcPrimaryBtnSx, width: '100%', py: 1.25, fontSize: 15 }}
          >
            {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'เพิ่มบัญชีและเปิดใช้งาน'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(resetResult)} onClose={() => setResetResult(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 800 }}>รหัสผ่านชั่วคราว (แสดงเพียงครั้งเดียว)</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            ผู้ใช้จะถูกบังคับให้เปลี่ยนรหัสผ่านหลังเข้าสู่ระบบ และ session เดิมทั้งหมดถูกยกเลิกแล้ว
          </Alert>
          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
            ผู้ใช้: {resetResult?.name}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
            รหัสผ่านชั่วคราว
          </Typography>
          <Box
            sx={{
              p: 1.5,
              borderRadius: '10px',
              border: `1px solid ${MC_COLORS.cardBorder}`,
              bgcolor: '#f6f8f6',
              fontFamily: 'monospace',
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: 1,
            }}
          >
            {resetResult?.password}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setResetResult(null)} sx={mcOutlinedBtnSx}>
            ปิด
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              if (resetResult && navigator.clipboard) {
                navigator.clipboard.writeText(resetResult.password).catch(() => {});
              }
              setToast('คัดลอกรหัสผ่านชั่วคราวแล้ว');
            }}
            sx={mcPrimaryBtnSx}
          >
            คัดลอกรหัสผ่าน
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(toast)} autoHideDuration={2500} onClose={() => setToast(null)} message={toast} />
    </McPageShell>
  );
}
