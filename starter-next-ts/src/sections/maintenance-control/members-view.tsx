'use client';

import type { GridColDef } from '@mui/x-data-grid';
import type { MemberAccount } from './mock-data';
import type { McToastMessage } from './toast-message';
import type { MemberFormInput, MemberSectionOption } from './types';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useEffect, type ReactNode } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import Dialog from '@mui/material/Dialog';
import { DataGrid } from '@mui/x-data-grid';
import Checkbox from '@mui/material/Checkbox';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import useMediaQuery from '@mui/material/useMediaQuery';
import FormControlLabel from '@mui/material/FormControlLabel';

import { Iconify } from 'src/components/iconify';

import { useRunOnce } from './use-run-once';
import { toastError } from './toast-message';
import { McToast } from './components/mc-toast';
import { McPageShell } from './components/mc-shell';
import { useMcConfirm } from './components/mc-confirm';
import { PhonePill, PhoneEmpty, PhonePager, PhoneSheet, PhoneSearch } from './components/phone-parts';
import {
  mcCardSx,
  MC_COLORS,
  mcDataGridSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  mcDataGridLocaleText,
} from './theme';
import {
  createMember,
  updateMember,
  updateMemberRole,
  fetchMemberPresence,
  resetMemberPassword,
  refreshOnlineStatuses,
  updateMemberAccountStatus,
} from './api-client';

// ----------------------------------------------------------------------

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

const CARDS_PER_PAGE = 10;

const ROLE_OPTIONS: {
  key: keyof MemberAccount['roles'];
  label: string;
  tone: 'green' | 'blue' | 'yellow' | 'purple';
}[] = [
  { key: 'reporter', label: 'ผู้แจ้งซ่อม', tone: 'green' },
  { key: 'technician', label: 'ช่างผู้ซ่อม', tone: 'blue' },
  { key: 'supervisor', label: 'Supervisor', tone: 'yellow' },
  { key: 'admin', label: 'Admin', tone: 'purple' },
];

// The highest role picks the avatar color.
function avatarSx({ roles }: MemberAccount) {
  if (roles.admin) return { color: MC_COLORS.purpleText, bgcolor: MC_COLORS.purpleSoft };
  if (roles.supervisor) return { color: '#2a1e00', bgcolor: MC_COLORS.yellowPrimary };
  if (roles.technician) return { color: MC_COLORS.info, bgcolor: MC_COLORS.infoSoft };
  return { color: MC_COLORS.greenText, bgcolor: MC_COLORS.greenSoft };
}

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

const memberOutlineSx = {
  borderRadius: '10px',
  bgcolor: '#ffffff',
  fontWeight: 600,
  '& .MuiOutlinedInput-notchedOutline': {
    borderColor: MC_COLORS.inputBorder,
    borderWidth: '1px',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    borderColor: MC_COLORS.greenMid,
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: MC_COLORS.greenMid,
    borderWidth: '1.5px',
  },
};

const memberInputSx = {
  '& .MuiOutlinedInput-root': memberOutlineSx,
  '& .MuiInputBase-input': { fontWeight: 600 },
};

const memberFieldLabelSx = {
  display: 'block',
  mb: 0.75,
  fontSize: 13,
  fontWeight: 700,
  color: MC_COLORS.textPrimary,
};

function MemberField({
  label,
  helperText,
  children,
}: {
  label: string;
  helperText?: string;
  children: ReactNode;
}) {
  return (
    <Box>
      <Typography variant="caption" sx={memberFieldLabelSx}>
        {label}
      </Typography>
      {children}
      {helperText ? (
        <Typography
          variant="caption"
          sx={{ display: 'block', mt: 0.75, color: MC_COLORS.textSecondary }}
        >
          {helperText}
        </Typography>
      ) : null}
    </Box>
  );
}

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

const FORM_FIELD_LABELS: [Exclude<keyof MemberFormState, 'accountType' | 'password'>, string][] = [
  ['employeeCode', 'รหัสพนักงาน'],
  ['firstName', 'ชื่อ'],
  ['lastName', 'นามสกุล'],
  ['nickname', 'ชื่อเล่น'],
  ['department', 'แผนก'],
  ['sectionId', 'ส่วนงาน'],
  ['position', 'ตำแหน่ง'],
  ['phone', 'เบอร์โทร'],
];

/** One "label: old → new" line per field that differs. */
function describeChanges(
  before: MemberFormState,
  after: MemberFormState,
  sections: MemberSectionOption[]
) {
  const show = (key: keyof MemberFormState, value: string) =>
    (key === 'sectionId' ? sections.find((item) => item.id === value)?.name : value) || '-';
  return FORM_FIELD_LABELS.filter(([key]) => before[key].trim() !== after[key].trim()).map(
    ([key, label]) => `${label}: ${show(key, before[key].trim())} → ${show(key, after[key].trim())}`
  );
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

const PASSWORD_RULES: { key: string; label: string; test: (password: string) => boolean }[] = [
  { key: 'length', label: 'อย่างน้อย 8 ตัวอักษร', test: (password) => password.length >= 8 },
  { key: 'upper', label: 'มี A-Z', test: (password) => /[A-Z]/.test(password) },
  { key: 'lower', label: 'มี a-z', test: (password) => /[a-z]/.test(password) },
  { key: 'digit', label: 'มีตัวเลข', test: (password) => /[0-9]/.test(password) },
  { key: 'special', label: 'มีอักขระพิเศษ', test: (password) => /[^A-Za-z0-9]/.test(password) },
];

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
  const router = useRouter();
  const [members, setMembers] = useState<MemberAccount[]>(initialMembers);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<McToastMessage | null>(null);
  const { running, runOnce } = useRunOnce(setToast);
  const [resetTarget, setResetTarget] = useState<MemberAccount | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MemberFormState>(emptyMemberForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { askConfirm, confirmDialog } = useMcConfirm();

  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const [cardPage, setCardPage] = useState(0);
  const [manageId, setManageId] = useState<string | null>(null);
  const managed = members.find((m) => m.id === manageId);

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

  useEffect(() => {
    let active = true;

    const pollPresence = async () => {
      const res = await fetchMemberPresence();
      if (!active || !res.ok) return;
      setMembers((prev) =>
        prev.map((m) => {
          const status = res.statuses[m.id];
          return status && (status.online !== m.online || status.lastSeen !== m.lastSeen)
            ? { ...m, online: status.online, lastSeen: status.lastSeen }
            : m;
        })
      );
    };

    void pollPresence();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void pollPresence();
    }, 15000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void pollPresence();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const withConnectionError = async (run: () => Promise<void>) => {
    try {
      await run();
    } catch {
      // The server may have saved it before the connection dropped.
      setToast(toastError('เชื่อมต่อไม่สำเร็จ กรุณารีเฟรชและตรวจสอบข้อมูลก่อนลองใหม่'));
    }
  };

  const askToggleRole = (member: MemberAccount, role: (typeof ROLE_OPTIONS)[number]) => {
    const nextValue = !member.roles[role.key];
    askConfirm({
      title: nextValue ? `ให้สิทธิ์ ${role.label}?` : `ถอนสิทธิ์ ${role.label}?`,
      subject: member.fullName,
      details: [`รหัสพนักงาน ${member.employeeCode}`],
      confirmLabel: nextValue ? 'ยืนยันให้สิทธิ์' : 'ยืนยันถอนสิทธิ์',
      danger: !nextValue,
      onConfirm: () => withConnectionError(() => saveRole(member.id, role.key, nextValue)),
    });
  };

  const saveRole = async (id: string, role: keyof MemberAccount['roles'], nextValue: boolean) => {
    const res = await updateMemberRole(id, role, nextValue);
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setMembers((prev) =>
      prev.map((m) => (m.id === id ? { ...m, roles: { ...m.roles, [role]: nextValue } } : m))
    );
    router.refresh();
  };

  const openResetPassword = (member: MemberAccount) => {
    setResetTarget(member);
    setResetPassword('');
    setResetError(null);
  };

  const closeResetPassword = () => {
    if (resetting) return;
    setResetTarget(null);
    setResetPassword('');
    setResetError(null);
  };

  const handleResetPassword = () => {
    if (!resetTarget) return;
    setResetError(null);
    const password = resetPassword.trim();
    const passwordError = validatePassword(password);
    if (passwordError) {
      setResetError(passwordError);
      return;
    }
    askConfirm({
      title: 'เปลี่ยนรหัสผ่านของบัญชีนี้?',
      subject: resetTarget.fullName,
      details: [`รหัสพนักงาน ${resetTarget.employeeCode}`],
      note: 'บัญชีนี้จะออกจากระบบทุกอุปกรณ์ และรหัสผ่านเดิมจะใช้ไม่ได้อีก',
      noteIsWarning: true,
      confirmLabel: 'ยืนยันเปลี่ยนรหัสผ่าน',
      onConfirm: () => withConnectionError(() => savePassword(resetTarget, password)),
    });
  };

  const savePassword = async (member: MemberAccount, password: string) => {
    setResetting(true);
    try {
      const res = await resetMemberPassword(member.id, password);
      if (!res.ok) {
        setResetError(res.error);
        return;
      }
      setResetTarget(null);
      setResetPassword('');
      setToast(`เปลี่ยนรหัสผ่านของ ${member.fullName} เรียบร้อยแล้ว`);
      router.refresh();
    } finally {
      setResetting(false);
    }
  };

  const askStatusChange = (member: MemberAccount, status: MemberAccount['accountStatus']) => {
    const suspend = status === 'ระงับชั่วคราว';
    askConfirm({
      title: suspend ? 'ระงับบัญชีนี้ชั่วคราว?' : 'เปิดใช้งานบัญชีนี้อีกครั้ง?',
      subject: member.fullName,
      details: [`รหัสพนักงาน ${member.employeeCode}`],
      note: suspend
        ? 'บัญชีนี้จะออกจากระบบทุกอุปกรณ์ และเข้าใช้งานไม่ได้จนกว่าจะเปิดใช้งานอีกครั้ง'
        : 'บัญชีนี้จะกลับมาเข้าสู่ระบบได้ตามสิทธิ์เดิม',
      noteIsWarning: suspend,
      confirmLabel: suspend ? 'ยืนยันระงับบัญชี' : 'ยืนยันเปิดใช้งาน',
      danger: suspend,
      onConfirm: () => withConnectionError(() => saveStatus(member.id, status)),
    });
  };

  const saveStatus = async (id: string, status: MemberAccount['accountStatus']) => {
    const res = await updateMemberAccountStatus(id, status);
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setMembers((prev) => prev.map((item) => (item.id === id ? { ...item, accountStatus: status } : item)));
    router.refresh();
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

  const handleSubmit = () => {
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

    const payload: MemberFormInput = {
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

    const editing = members.find((m) => m.id === editingId);
    if (editing) {
      const changes = describeChanges(formFromMember(editing, sections), form, sections);
      askConfirm({
        title: 'บันทึกการแก้ไขบัญชีนี้?',
        subject: `${editing.fullName} · ${editing.employeeCode}`,
        details: changes.length ? changes : ['ไม่มีข้อมูลที่เปลี่ยนแปลง'],
        confirmLabel: 'ยืนยันบันทึก',
        onConfirm: () => withConnectionError(() => saveMember(payload)),
      });
      return;
    }
    askConfirm({
      title: 'เพิ่มบัญชีนี้?',
      subject: `${firstName} ${lastName}`,
      details: [
        `รหัสพนักงาน ${form.employeeCode.trim()}`,
        ACCOUNT_TYPE_OPTIONS.find((option) => option.key === form.accountType)?.title ?? '-',
      ],
      note: 'บัญชีจะเปิดใช้งานทันที',
      confirmLabel: 'ยืนยันเพิ่มบัญชี',
      onConfirm: () => withConnectionError(() => saveMember(payload)),
    });
  };

  const saveMember = async (payload: MemberFormInput) => {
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
        router.refresh();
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
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const refreshOnline = async () => {
    const res = await refreshOnlineStatuses();
    if (!res.ok) {
      setToast(toastError(res.error));
      return;
    }
    setMembers(res.members);
    setToast('อัปเดตสถานะออนไลน์เรียบร้อย');
    router.refresh();
  };

  const handleRefreshOnline = () =>
    runOnce(
      'refreshOnline',
      refreshOnline,
      'อัปเดตสถานะไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'
    );

  const columns: GridColDef<MemberAccount>[] = [
    {
      field: 'online',
      headerName: 'สถานะใช้งาน',
      flex: 0.8,
      minWidth: 108,
      cellClassName: 'mc-cell-wrap',
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="caption"
            sx={{ fontWeight: 800, color: row.online ? MC_COLORS.success : MC_COLORS.textMuted, whiteSpace: 'nowrap' }}
          >
            ● {row.online ? 'Online' : 'Offline'}
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', color: MC_COLORS.textMuted, fontSize: 11 }}>
            ล่าสุด {row.lastSeen}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'accountStatus',
      headerName: 'สถานะบัญชี',
      flex: 0.8,
      minWidth: 134,
      renderCell: ({ row }) => (
        <Select
          size="small"
          value={row.accountStatus}
          onChange={(e) => askStatusChange(row, e.target.value as MemberAccount['accountStatus'])}
          sx={{ borderRadius: '10px', minWidth: 112, fontSize: 13 }}
        >
          <MenuItem value="ใช้งาน">ใช้งาน</MenuItem>
          <MenuItem value="ระงับชั่วคราว">ระงับชั่วคราว</MenuItem>
        </Select>
      ),
    },
    {
      field: 'employeeCode',
      headerName: 'รหัสพนักงาน',
      flex: 0.75,
      minWidth: 104,
      cellClassName: 'mc-cell-wrap',
      renderCell: ({ row }) => (
        <Typography sx={{ fontWeight: 800, fontSize: 13.5 }}>{row.employeeCode}</Typography>
      ),
    },
    {
      field: 'fullName',
      headerName: 'ชื่อผู้ใช้งาน',
      flex: 1.2,
      minWidth: 124,
      cellClassName: 'mc-cell-wrap',
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.fullName}</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>ชื่อเล่น {row.nickname}</Typography>
        </Box>
      ),
    },
    {
      field: 'department',
      headerName: 'แผนก / ตำแหน่ง',
      flex: 1.3,
      minWidth: 136,
      renderCell: ({ row }) => (
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.department}</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, display: 'block' }}>{row.position}</Typography>
          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{row.section}</Typography>
        </Box>
      ),
    },
    {
      field: 'phone',
      headerName: 'เบอร์โทร',
      flex: 0.75,
      minWidth: 100,
    },
    {
      field: 'roles',
      headerName: 'สิทธิ์ (เลือกได้หลายสิทธิ์)',
      flex: 1.3,
      minWidth: 188,
      sortable: false,
      renderCell: ({ row }) => (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            columnGap: 0.5,
            alignItems: 'center',
            width: '100%',
          }}
        >
          {ROLE_OPTIONS.map((role) => (
            <FormControlLabel
              key={role.key}
              sx={{ m: 0, '& .MuiFormControlLabel-label': { minWidth: 0 } }}
              control={
                <Checkbox
                  size="small"
                  checked={row.roles[role.key]}
                  onChange={() => askToggleRole(row, role)}
                  sx={{ p: 0.5, mr: 0.25, '&.Mui-checked': { color: MC_COLORS.greenPrimary } }}
                />
              }
              label={<Typography variant="caption" noWrap sx={{ fontWeight: 600, fontSize: 11.5 }}>{role.label}</Typography>}
            />
          ))}
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: 'จัดการ',
      flex: 1.15,
      minWidth: 120,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: ({ row }) => (
        <Stack spacing={0.5}>
          <Button
            size="small"
            variant="outlined"
            onClick={() => openEdit(row)}
            sx={{ ...mcOutlinedBtnSx, px: 1.25, py: 0.5, fontSize: 11.5, whiteSpace: 'nowrap' }}
          >
            แก้ไขข้อมูล
          </Button>
          <Button
            size="small"
            onClick={() => openResetPassword(row)}
            sx={{
              bgcolor: MC_COLORS.yellowSoft,
              border: `1px solid ${MC_COLORS.yellowBorder}`,
              color: MC_COLORS.yellowText,
              fontWeight: 700,
              borderRadius: '10px',
              px: 1.25,
              py: 0.5,
              fontSize: 11.5,
              whiteSpace: 'nowrap',
            }}
          >
            รีเซ็ตรหัสผ่าน
          </Button>
        </Stack>
      ),
    },
  ];

  const renderPhoneList = () => (
    <>
      <Box sx={{ ...mcCardSx, p: 1.75, mb: 1.5 }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1.25 }}>
          <Stack direction="row" spacing={0.75}>
            <PhonePill tone="green">● Online {onlineCount}</PhonePill>
            <PhonePill tone="neutral">{members.length} บัญชี</PhonePill>
          </Stack>
          <Button
            startIcon={<Iconify icon="mc:refresh" width={18} />}
            disabled={running !== null}
            onClick={handleRefreshOnline}
            sx={{ ...mcOutlinedBtnSx, px: 1.5, minHeight: 44, whiteSpace: 'nowrap' }}
          >
            อัปเดตสถานะ
          </Button>
        </Stack>
        <PhoneSearch
          label="ค้นหาบัญชีสมาชิก"
          placeholder="ค้นหารหัส ชื่อ ชื่อเล่น หรือแผนก"
          value={search}
          onChange={(value) => {
            setSearch(value);
            setCardPage(0);
          }}
        />
        <Button
          fullWidth
          variant="contained"
          startIcon={<Iconify icon="mingcute:add-line" />}
          onClick={openCreate}
          sx={{ ...mcPrimaryBtnSx, minHeight: 46 }}
        >
          เพิ่มบัญชี
        </Button>
      </Box>

      {filtered.length === 0 && (
        <PhoneEmpty>ไม่พบบัญชีสมาชิกที่ค้นหา</PhoneEmpty>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 1.25 }}>
        {filtered.slice(cardPage * CARDS_PER_PAGE, (cardPage + 1) * CARDS_PER_PAGE).map((member) => {
          const active = member.accountStatus === 'ใช้งาน';
          return (
            <Box key={member.id} sx={{ ...mcCardSx, p: 1.75 }}>
              <Stack direction="row" alignItems="center" spacing={1.25}>
                <Box
                  aria-hidden
                  sx={{
                    width: 44,
                    height: 44,
                    flexShrink: 0,
                    fontSize: 18,
                    fontWeight: 800,
                    display: 'grid',
                    placeItems: 'center',
                    borderRadius: '14px',
                    ...avatarSx(member),
                  }}
                >
                  {/* Skip a leading Thai vowel, which cannot stand alone. */}
                  {member.fullName.replace(/^[เแโใไ]/, '').slice(0, 1)}
                </Box>
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 800, overflowWrap: 'anywhere' }}>{member.fullName}</Typography>
                  <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                    {member.employeeCode} · ชื่อเล่น {member.nickname || '-'}
                  </Typography>
                </Box>
                <IconButton
                  aria-label={`สิทธิ์และสถานะบัญชี ${member.fullName}`}
                  onClick={() => setManageId(member.id)}
                  sx={{ width: 44, height: 44 }}
                >
                  <Iconify icon="eva:more-vertical-fill" />
                </IconButton>
              </Stack>

              <Typography sx={{ mt: 1, fontSize: 13.5, overflowWrap: 'anywhere' }}>
                {[member.department, member.position].filter((v) => v && v !== '-').join(' · ') || 'ไม่ระบุแผนก'}
              </Typography>
              <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                {[member.section, member.phone && `โทร ${member.phone}`].filter((v) => v && v !== '-').join(' · ')}
              </Typography>
              <Stack direction="row" flexWrap="wrap" sx={{ mt: 1, gap: 0.75 }}>
                {ROLE_OPTIONS.filter((role) => member.roles[role.key]).map((role) => (
                  <PhonePill key={role.key} tone={role.tone}>{role.label}</PhonePill>
                ))}
              </Stack>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                spacing={1}
                sx={{ my: 1.25, py: 1, borderTop: `1px solid ${MC_COLORS.cardBorder}`, borderBottom: `1px solid ${MC_COLORS.cardBorder}` }}
              >
                <Typography sx={{ fontSize: 12.5, fontWeight: 700, color: member.online ? MC_COLORS.success : MC_COLORS.textSecondary }}>
                  ● {member.online ? 'Online' : 'Offline'} · ล่าสุด {member.lastSeen}
                </Typography>
                <PhonePill tone={active ? 'green' : 'neutral'}>{member.accountStatus}</PhonePill>
              </Stack>
              <Stack direction="row" spacing={1}>
                <Button startIcon={<Iconify icon="mc:edit" />} onClick={() => openEdit(member)} sx={{ ...mcOutlinedBtnSx, flex: 1, minHeight: 44 }}>
                  แก้ไขข้อมูล
                </Button>
                <Button
                  startIcon={<Iconify icon="mc:lock" />}
                  onClick={() => openResetPassword(member)}
                  sx={{
                    flex: 1,
                    minHeight: 44,
                    fontWeight: 700,
                    borderRadius: '12px',
                    color: MC_COLORS.yellowText,
                    bgcolor: MC_COLORS.yellowSoft,
                    border: `1px solid ${MC_COLORS.yellowBorder}`,
                  }}
                >
                  รีเซ็ตรหัสผ่าน
                </Button>
              </Stack>
            </Box>
          );
        })}
      </Box>
      <PhonePager count={filtered.length} page={cardPage} perPage={CARDS_PER_PAGE} onChange={setCardPage} />

      <PhoneSheet
        open={Boolean(managed)}
        onClose={() => setManageId(null)}
        title="สิทธิ์และสถานะบัญชี"
        subtitle={managed && `${managed.fullName} · ${managed.employeeCode}`}
      >
        {managed && (
          <>
            <Box>
              <Typography sx={{ fontSize: 14, fontWeight: 800 }}>สิทธิ์การใช้งาน</Typography>
              <Typography sx={{ mb: 0.5, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                เลือกได้หลายสิทธิ์ · มีผลทันทีหลังยืนยัน
              </Typography>
              {ROLE_OPTIONS.map((role) => (
                <FormControlLabel
                  key={role.key}
                  label={role.label}
                  sx={{ m: 0, width: 1, minHeight: 48 }}
                  control={
                    <Checkbox
                      checked={managed.roles[role.key]}
                      onChange={() => askToggleRole(managed, role)}
                      sx={{ '&.Mui-checked': { color: MC_COLORS.greenPrimary } }}
                    />
                  }
                />
              ))}
            </Box>
            <Box>
              <Typography sx={{ mb: 1, fontSize: 14, fontWeight: 800 }}>
                สถานะบัญชี: {managed.accountStatus}
              </Typography>
              {managed.accountStatus === 'ใช้งาน' ? (
                <Button
                  fullWidth
                  onClick={() => askStatusChange(managed, 'ระงับชั่วคราว')}
                  sx={{ ...mcOutlinedBtnSx, minHeight: 46, color: MC_COLORS.danger, borderColor: MC_COLORS.overdueBorder }}
                >
                  ระงับบัญชีชั่วคราว
                </Button>
              ) : (
                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => askStatusChange(managed, 'ใช้งาน')}
                  sx={{ ...mcPrimaryBtnSx, minHeight: 46 }}
                >
                  เปิดใช้งานบัญชีอีกครั้ง
                </Button>
              )}
            </Box>
          </>
        )}
      </PhoneSheet>
    </>
  );

  return (
    <McPageShell
      title="บัญชีสมาชิก"
      subtitle="ตรวจสอบและจัดการบัญชีผู้ใช้งานทั้งหมด"
    >
      {isPhone ? renderPhoneList() : (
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
            <Box sx={{ px: 1.5, py: 0.45, borderRadius: 99, bgcolor: '#e6f7ed', color: MC_COLORS.success, fontSize: 12, fontWeight: 700 }}>
              ● Online {onlineCount}
            </Box>
            <Box sx={{ px: 1.5, py: 0.45, borderRadius: 99, bgcolor: MC_COLORS.neutralSoft, color: MC_COLORS.textSecondary, fontSize: 12, fontWeight: 700 }}>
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
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: MC_COLORS.surfaceSoft } }}
          />
          <Button
            variant="outlined"
            startIcon={<Iconify icon="solar:restart-bold" width={16} />}
            disabled={running !== null}
            onClick={handleRefreshOnline}
            sx={{ ...mcOutlinedBtnSx, whiteSpace: 'nowrap' }}
          >
            อัปเดตสถานะ
          </Button>
        </Stack>

        <DataGrid
          rows={filtered}
          columns={columns}
          getRowId={(row) => row.id}
          autoHeight
          disableRowSelectionOnClick
          showToolbar={false}
          rowHeight={78}
          columnHeaderHeight={44}
          pageSizeOptions={[10, 25, 50]}
          initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          sx={{ ...mcDataGridSx, '& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader': { px: 1.25 } }}
          localeText={{ ...mcDataGridLocaleText, noRowsLabel: 'ไม่พบบัญชีสมาชิกที่ค้นหา' }}
        />
      </Box>
      )}

      <Dialog
        open={formOpen}
        onClose={closeForm}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              width: 780,
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: '18px',
            },
          },
        }}
      >
        <DialogTitle component="div" sx={{ position: 'relative', px: { xs: 2.5, sm: 4 }, pt: { xs: 3, sm: 4 }, pb: 1.5, pr: 7 }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            {editingId ? 'แก้ไขข้อมูลบัญชี' : 'เพิ่มบัญชีใหม่'}
          </Typography>
          <Typography variant="body2" sx={{ color: MC_COLORS.textSecondary, mt: 0.5 }}>
            {editingId
              ? form.employeeCode || '-'
              : 'เลือกประเภทบัญชีและกำหนดรหัสผ่านเริ่มต้นให้ผู้ใช้งาน'}
          </Typography>
          <IconButton
            aria-label="ปิด"
            onClick={closeForm}
            disabled={saving}
            sx={{ position: 'absolute', top: 16, right: 16 }}
          >
            <Iconify icon="mingcute:close-line" width={20} />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 2.5, sm: 4 }, pt: 1 }}>
          <Stack spacing={2.25} sx={{ pt: 1 }}>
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
                        bgcolor: selected ? MC_COLORS.surfaceTint : '#ffffff',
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

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <MemberField label="รหัสพนักงาน">
                  <TextField
                    placeholder="เช่น 65001234"
                    size="small"
                    fullWidth
                    value={form.employeeCode}
                    onChange={(e) => setField('employeeCode', e.target.value)}
                    sx={memberInputSx}
                  />
                </MemberField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <MemberField label="ชื่อ">
                  <TextField
                    placeholder="ชื่อ"
                    size="small"
                    fullWidth
                    value={form.firstName}
                    onChange={(e) => setField('firstName', e.target.value)}
                    sx={memberInputSx}
                  />
                </MemberField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <MemberField label="นามสกุล">
                  <TextField
                    placeholder="นามสกุล"
                    size="small"
                    fullWidth
                    value={form.lastName}
                    onChange={(e) => setField('lastName', e.target.value)}
                    sx={memberInputSx}
                  />
                </MemberField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <MemberField label="ชื่อเล่น">
                  <TextField
                    placeholder="ชื่อเล่น"
                    size="small"
                    fullWidth
                    value={form.nickname}
                    onChange={(e) => setField('nickname', e.target.value)}
                    sx={memberInputSx}
                  />
                </MemberField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <MemberField label="แผนก">
                  <TextField
                    placeholder="เช่น ASRS"
                    size="small"
                    fullWidth
                    value={form.department}
                    onChange={(e) => setField('department', e.target.value)}
                    sx={memberInputSx}
                  />
                </MemberField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <MemberField label="ส่วนงาน">
                  <Select
                    size="small"
                    fullWidth
                    displayEmpty
                    value={form.sectionId}
                    onChange={(e) => setField('sectionId', e.target.value)}
                    sx={memberOutlineSx}
                  >
                    <MenuItem value="">ไม่ระบุ</MenuItem>
                    {sections.map((section) => (
                      <MenuItem key={section.id} value={section.id}>
                        {section.name}
                      </MenuItem>
                    ))}
                  </Select>
                </MemberField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <MemberField label="ตำแหน่ง">
                  <TextField
                    placeholder="เช่น Technician"
                    size="small"
                    fullWidth
                    value={form.position}
                    onChange={(e) => setField('position', e.target.value)}
                    sx={memberInputSx}
                  />
                </MemberField>
              </Grid>
              <Grid size={{ xs: 12 }}>
                <MemberField label="เบอร์โทร" helperText="เบอร์มือถือ 10 หลัก หรือเบอร์ภายใน 3-6 หลัก">
                  <TextField
                    placeholder="0812345678 หรือ 1234"
                    size="small"
                    fullWidth
                    value={form.phone}
                    onChange={(e) => setField('phone', e.target.value)}
                    sx={memberInputSx}
                  />
                </MemberField>
              </Grid>

              {!editingId && (
                <Grid size={{ xs: 12 }}>
                  <MemberField label="รหัสผ่านเริ่มต้น">
                    <TextField
                      type="password"
                      placeholder="อย่างน้อย 8 ตัวอักษร"
                      size="small"
                      fullWidth
                      value={form.password}
                      onChange={(e) => setField('password', e.target.value)}
                      sx={memberInputSx}
                    />
                    <Stack direction="row" flexWrap="wrap" sx={{ gap: 0.75, mt: 1 }}>
                      {PASSWORD_RULES.map((rule) => {
                        const met = rule.test(form.password.trim());
                        return (
                          <Box
                            key={rule.key}
                            sx={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 0.4,
                              px: 1,
                              py: 0.35,
                              borderRadius: '8px',
                              fontSize: 11.5,
                              fontWeight: 700,
                              bgcolor: met ? MC_COLORS.greenSoft : MC_COLORS.neutralSoft,
                              color: met ? MC_COLORS.greenText : MC_COLORS.textSecondary,
                            }}
                          >
                            {met ? <Iconify icon="mc:check" width={13} /> : '•'} {rule.label}
                          </Box>
                        );
                      })}
                    </Stack>
                  </MemberField>
                </Grid>
              )}
            </Grid>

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
        <DialogActions sx={{ px: { xs: 2.5, sm: 4 }, pb: { xs: 3, sm: 4 }, pt: 2 }}>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={saving || (!editingId && Boolean(validatePassword(form.password.trim())))}
            sx={{ ...mcPrimaryBtnSx, width: '100%', py: 1.4, fontSize: 15 }}
          >
            {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกข้อมูลบัญชี' : 'เพิ่มบัญชีและเปิดใช้งาน'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(resetTarget)}
        onClose={closeResetPassword}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              width: 600,
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: '18px',
            },
          },
        }}
      >
        <DialogTitle component="div" sx={{ position: 'relative', px: { xs: 2.5, sm: 4 }, pt: { xs: 3, sm: 4 }, pb: 1.5, pr: 7 }}>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            รีเซ็ตรหัสผ่าน
          </Typography>
          <Typography variant="body1" sx={{ color: MC_COLORS.textSecondary, mt: 0.75 }}>
            {resetTarget?.fullName} · {resetTarget?.employeeCode}
          </Typography>
          <IconButton
            aria-label="ปิด"
            onClick={closeResetPassword}
            disabled={resetting}
            sx={{ position: 'absolute', top: 16, right: 16 }}
          >
            <Iconify icon="mingcute:close-line" width={20} />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 2.5, sm: 4 }, pt: 1 }}>
          <Stack spacing={1.75} sx={{ pt: 1.5 }}>
            {resetError && <Alert severity="error">{resetError}</Alert>}

            <Box>
              <Typography variant="caption" sx={memberFieldLabelSx}>
                รหัสผ่านใหม่
              </Typography>
              <TextField
                autoFocus
                type="text"
                placeholder="อย่างน้อย 8 ตัวอักษร"
                fullWidth
                value={resetPassword}
                onChange={(e) => setResetPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  // Without this, the same key press also hits the button the dialog focuses.
                  e.preventDefault();
                  handleResetPassword();
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '12px',
                    bgcolor: '#ffffff',
                    '& .MuiOutlinedInput-notchedOutline': {
                      borderColor: MC_COLORS.inputBorder,
                      borderWidth: '1px',
                    },
                    '&:hover .MuiOutlinedInput-notchedOutline': {
                      borderColor: MC_COLORS.yellowPrimary,
                    },
                    '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
                      borderColor: MC_COLORS.yellowPrimary,
                      borderWidth: '2px',
                    },
                  },
                  '& .MuiInputBase-input': {
                    py: 1.6,
                    fontWeight: 600,
                    '&::placeholder': { color: MC_COLORS.textSecondary, opacity: 1, fontWeight: 500 },
                  },
                }}
              />
            </Box>

            <Box
              sx={{
                px: 2,
                py: 1.4,
                borderRadius: '10px',
                bgcolor: MC_COLORS.greenSoft,
                color: MC_COLORS.greenText,
                fontSize: 13.5,
                fontWeight: 500,
              }}
            >
              ต้องมี A–Z, a–z, ตัวเลข และอักขระพิเศษ
            </Box>

            <Box
              sx={{
                px: 2,
                py: 1.4,
                borderRadius: '10px',
                bgcolor: MC_COLORS.yellowSoft,
                border: `1px solid ${MC_COLORS.yellowBorder}`,
                color: MC_COLORS.yellowText,
                fontSize: 13.5,
                fontWeight: 500,
              }}
            >
              บัญชีนี้จะถูกออกจากระบบทุกอุปกรณ์ และต้องเข้าสู่ระบบด้วยรหัสผ่านใหม่
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: { xs: 2.5, sm: 4 }, pb: { xs: 3, sm: 4 }, pt: 2 }}>
          <Button
            variant="contained"
            onClick={handleResetPassword}
            disabled={resetting}
            sx={{ ...mcPrimaryBtnSx, width: '100%', py: 1.5, fontSize: 15 }}
          >
            {resetting ? 'กำลังบันทึก...' : 'เปลี่ยนรหัสผ่าน'}
          </Button>
        </DialogActions>
      </Dialog>

      {confirmDialog}
      <McToast message={toast} onClose={() => setToast(null)} />
    </McPageShell>
  );
}
