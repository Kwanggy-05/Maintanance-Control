'use client';

import type { RepairTicket } from '../mock-data';
import type { TicketFormOptions } from '../types';

import { useRouter } from 'next/navigation';
import { useRef, useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Menu from '@mui/material/Menu';
import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import Select from '@mui/material/Select';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';

import { Iconify } from 'src/components/iconify';
import { ThaiDatePicker } from 'src/components/thai-date-picker';

import { s } from '../mobile/mobile-ui';
import { ALL_BRANCHES } from '../branches';
import { StatusPill } from './status-legend';
import { SignaturePad } from './signature-pad';
import { useIsMobile } from '../mobile/use-is-mobile';
import { CameraCaptureModal } from './camera-capture-modal';
import { PhotoAttachmentGrid } from './photo-attachment-grid';
import { MAX_PHOTOS, addPhotosWithinLimit } from '../photo-limit';
import { useMcCurrentUser } from '../context/current-user-context';
import {
  canRequestTicketCancel,
  canCancelTicketDirectly,
  canApproveCancelRequests,
} from '../permissions';
import {
  MC_COLORS,
  mcDarkBtnSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  type TicketStatus,
  TICKET_STATUS_META,
} from '../theme';
import {
  acceptTicket,
  assignTicket,
  cancelTicket,
  saveRepairTeam,
  saveVendorDetails,
  addRepairDetailLog,
  saveTicketExpenses,
  updateTicketStatus,
  requestTicketCancel,
  rejectCancelRequest,
  updateTicketDetails,
  approveCancelRequest,
  getTicketFormOptions,
  submitRepairToReporter,
  saveReplacementDetails,
  submitReporterInspection,
} from '../api-client';

// ----------------------------------------------------------------------

type Props = {
  ticket: RepairTicket | null;
  onClose: () => void;
  onUpdated?: (ticket: RepairTicket) => void;
};

type ActionBusy = 'accept' | 'assign' | 'cancel' | 'review' | 'status' | null;

type RepairWizardStep = 1 | 2 | 3 | 4;

type ExpenseDraft = {
  key: string;
  type: 'labor' | 'external' | 'travel' | 'other';
  detail: string;
  amount: string;
};

const EXPENSE_TYPE_OPTIONS: { value: ExpenseDraft['type']; label: string }[] = [
  { value: 'labor', label: 'ค่าแรง' },
  { value: 'external', label: 'ค่าบริการภายนอก' },
  { value: 'travel', label: 'ค่าเดินทาง' },
  { value: 'other', label: 'ค่าใช้จ่ายอื่น' },
];

const REPAIR_WIZARD_STEPS: { step: RepairWizardStep; label: string }[] = [
  { step: 1, label: 'ค่าใช้จ่าย' },
  { step: 2, label: 'รายละเอียดการซ่อม' },
  { step: 3, label: 'ผู้ร่วมงาน' },
  { step: 4, label: 'ส่งตรวจรับ' },
];

const STATUS_FLOW: Record<TicketStatus, TicketStatus[]> = {
  waiting: [],
  accepted: ['repairing'],
  repairing: ['waiting_parts', 'waiting_vendor', 'done', 'need_replace'],
  waiting_parts: ['repairing'],
  waiting_vendor: ['repairing'],
  done: ['repairing', 'need_replace'],
  need_replace: ['repairing', 'done'],
  waiting_inspect: ['repairing'],
  pending_cancel: [],
  closed: [],
  cancelled: [],
};

const EMPTY_OPTIONS: TicketFormOptions = {
  categories: [],
  zones: [],
  sections: [],
  assets: [],
  technicians: [],
};

const fieldLabelSx = {
  fontSize: 12.5,
  fontWeight: 600,
  color: MC_COLORS.textSecondary,
  mb: 0.4,
} as const;

const fieldValueSx = {
  fontSize: 14.5,
  fontWeight: 700,
  color: MC_COLORS.textPrimary,
} as const;

const inputSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#ffffff',
    borderRadius: '10px',
    fontSize: 14,
    '& fieldset': { borderColor: MC_COLORS.cardBorder },
  },
  '& .MuiInputBase-input::placeholder': {
    color: MC_COLORS.textMuted,
    opacity: 1,
  },
} as const;

const selectSx = {
  bgcolor: '#ffffff',
  borderRadius: '10px',
  fontSize: 14,
  '& .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.cardBorder },
} as const;

export function TicketDetailModal({ ticket, onClose, onUpdated }: Props) {
  const currentUser = useMcCurrentUser();
  const isMobile = useIsMobile();
  const router = useRouter();
  const canEdit = Boolean(currentUser && (currentUser.roles.technician || currentUser.roles.admin));
  const canAccept = Boolean(
    currentUser &&
      (currentUser.roles.technician || currentUser.roles.supervisor || currentUser.roles.admin)
  );
  const canManageStatus = canAccept;
  const canAssign = Boolean(
    currentUser && (currentUser.roles.supervisor || currentUser.roles.admin)
  );
  const canWorkRepair = canAccept;
  // Supervisor cancels at once; technician/admin send a request for a supervisor to approve.
  const canCancelDirect = canCancelTicketDirectly(currentUser);
  const canRequestCancel = canRequestTicketCancel(currentUser);
  const canReviewCancel = canApproveCancelRequests(currentUser);

  const prevTicketIdRef = useRef<string | null>(null);
  const closingGalleryRef = useRef<HTMLInputElement>(null);
  const [closingFiles, setClosingFiles] = useState<File[]>([]);
  const [closingCameraOpen, setClosingCameraOpen] = useState(false);
  const [repairStep, setRepairStep] = useState<RepairWizardStep>(1);
  const [expenses, setExpenses] = useState<ExpenseDraft[]>([]);
  const [repairDetail, setRepairDetail] = useState('');
  const [workingWith, setWorkingWith] = useState('');
  const [serviceReceiver, setServiceReceiver] = useState('');
  const [wizardBusy, setWizardBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState<ActionBusy>(null);
  const [options, setOptions] = useState<TicketFormOptions>(EMPTY_OPTIONS);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [stepsAnchor, setStepsAnchor] = useState<HTMLElement | null>(null);
  const [technicianId, setTechnicianId] = useState('');
  const [assignUrgency, setAssignUrgency] = useState('ปกติ');
  const [cancelReason, setCancelReason] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [vendorPhone, setVendorPhone] = useState('');
  const [vendorAppointmentAt, setVendorAppointmentAt] = useState('');
  const [vendorQuoteNo, setVendorQuoteNo] = useState('');
  const [vendorCost, setVendorCost] = useState('');
  const [vendorNote, setVendorNote] = useState('');
  const [vendorBusy, setVendorBusy] = useState(false);
  const [replacementReason, setReplacementReason] = useState('');
  const [replacementItems, setReplacementItems] = useState('');
  const [replacementBudget, setReplacementBudget] = useState('');
  const [replacementApprover, setReplacementApprover] = useState('');
  const [replacementBusy, setReplacementBusy] = useState(false);
  const [inspectionChoice, setInspectionChoice] = useState<'accepted' | 'rejected'>('accepted');
  const [inspectionNote, setInspectionNote] = useState('');
  const [signerName, setSignerName] = useState('');
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const [inspectionBusy, setInspectionBusy] = useState(false);

  const [form, setForm] = useState({
    categoryId: '',
    deviceName: '',
    location: '',
    zoneId: '',
    assetCode: '',
    breakdownGroup: '',
    urgency: 'ปกติ',
    issue: '',
  });

  useEffect(() => {
    if (!ticket) {
      prevTicketIdRef.current = null;
      return;
    }
    const isSameTicket = prevTicketIdRef.current === ticket.id;
    prevTicketIdRef.current = ticket.id;
    setStepsAnchor(null);
    setActionBusy(null);

    if (isSameTicket) return;

    setSavedNotice(false);
    setError(null);
    setRepairStep(1);
    setExpenses([]);
    setRepairDetail('');
    setClosingFiles([]);
    setClosingCameraOpen(false);
    setWorkingWith(ticket.workingWith ?? '');
    setServiceReceiver(ticket.serviceReceiver ?? '');
    setWizardBusy(false);
    setTechnicianId(ticket.technicianId ?? '');
    setAssignUrgency(ticket.urgency ?? 'ปกติ');
    setCancelReason('');
    setVendorName(ticket.vendorName ?? '');
    setVendorPhone(ticket.vendorPhone ?? '');
    setVendorAppointmentAt('');
    setVendorQuoteNo(ticket.vendorQuoteNo ?? '');
    setVendorCost(ticket.vendorCost ? String(ticket.vendorCost) : '');
    setVendorNote(ticket.vendorNote ?? '');
    setVendorBusy(false);
    setReplacementReason(ticket.replacementReason ?? '');
    setReplacementItems(ticket.replacementItems ?? '');
    setReplacementBudget(ticket.replacementBudget ? String(ticket.replacementBudget) : '');
    setReplacementApprover(ticket.replacementApprover ?? '');
    setReplacementBusy(false);
    setInspectionChoice('accepted');
    setInspectionNote('');
    setSignerName(ticket.reporterName);
    setSignatureDataUrl(null);
    setInspectionBusy(false);
    setForm({
      categoryId: ticket.categoryId ?? '',
      deviceName: ticket.deviceName ?? '',
      location: ticket.location ?? '',
      zoneId: ticket.zoneId ?? '',
      assetCode: ticket.assetCode ?? '',
      breakdownGroup: ticket.breakdownGroup ?? '',
      urgency: ticket.urgency ?? 'ปกติ',
      issue: ticket.issue,
    });

    setOptionsLoading(true);
    getTicketFormOptions()
      .then((res) => {
        setOptions(res);
        setForm((prev) => ({
          ...prev,
          categoryId:
            prev.categoryId || res.categories.find((c) => c.name === ticket.category)?.id || '',
          zoneId: prev.zoneId || res.zones.find((z) => z.name === ticket.zone)?.id || '',
        }));
      })
      .catch(() => setOptions(EMPTY_OPTIONS))
      .finally(() => setOptionsLoading(false));
  }, [ticket]);

  if (!ticket) return null;

  const isOpenTicket = ticket.status !== 'closed' && ticket.status !== 'cancelled';
  const isActiveRepair =
    ticket.status === 'accepted' ||
    ticket.status === 'repairing' ||
    ticket.status === 'waiting_parts' ||
    ticket.status === 'waiting_vendor' ||
    ticket.status === 'done' ||
    ticket.status === 'need_replace';
  const showRepairWizard = isOpenTicket && isActiveRepair;
  const hasClosingPhoto =
    closingFiles.length > 0 ||
    Boolean(ticket.photos?.some((photo) => photo.type === 'closing_photo'));
  const canSubmitToReporter = ticket.status === 'done' || ticket.status === 'need_replace';
  const isReporter = Boolean(
    currentUser && ticket.reporterId && ticket.reporterId === String(currentUser.id)
  );
  const canInspect = Boolean(
    currentUser &&
      (isReporter ||
        currentUser.roles.technician ||
        currentUser.roles.supervisor ||
        currentUser.roles.admin)
  );
  const technicianDisplay =
    ticket.technicianName && ticket.technicianName !== '-'
      ? ticket.technicianName
      : 'ยังไม่มีผู้รับงาน';
  const closerName =
    ticket.closerName || (ticket.technicianName !== '-' ? ticket.technicianName : '') || '-';
  const lastUpdatedBy =
    ticket.closerName || (ticket.technicianName !== '-' ? ticket.technicianName : '') || '-';
  const lastUpdatedAt = ticket.closedAt || ticket.acceptedAt || ticket.createdAt;
  const canAssignNow = canAssign && Boolean(technicianId) && actionBusy !== 'assign';
  const isOnHold = ticket.status === 'pending_cancel';
  const pendingCancelRequest = ticket.cancelRequests?.find((r) => r.status === 'pending');
  const lastCancelRequest = ticket.cancelRequests?.at(-1);
  const canEditNow = canEdit && !isOnHold;
  const canCancelNow =
    (canCancelDirect || canRequestCancel) &&
    Boolean(cancelReason.trim()) &&
    actionBusy !== 'cancel';

  const addExpenseRow = () => {
    setExpenses((prev) => [
      ...prev,
      {
        key: `${Date.now()}-${Math.random()}`,
        type: 'labor',
        detail: '',
        amount: '',
      },
    ]);
  };

  const updateExpenseRow = (key: string, patch: Partial<ExpenseDraft>) => {
    setExpenses((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));
  };

  const removeExpenseRow = (key: string) => {
    setExpenses((prev) => prev.filter((item) => item.key !== key));
  };

  const closingPhotoRoom = () => {
    const existingCount =
      ticket.photos?.filter((photo) => photo.type === 'closing_photo').length ?? 0;
    return Math.max(0, MAX_PHOTOS - existingCount);
  };

  const handleClosingFilesPicked = (picked: FileList | null) => {
    if (!picked || picked.length === 0) return;
    const result = addPhotosWithinLimit(closingFiles, picked, closingPhotoRoom());
    setClosingFiles(result.files);
    setError(result.exceeded ? `แนบรูปหลังซ่อมได้สูงสุด ${MAX_PHOTOS} รูป` : null);
    if (closingGalleryRef.current) closingGalleryRef.current.value = '';
  };

  const handleClosingCameraCapture = (file: File) => {
    const result = addPhotosWithinLimit(closingFiles, [file], closingPhotoRoom());
    setClosingFiles(result.files);
    setError(result.exceeded ? `แนบรูปหลังซ่อมได้สูงสุด ${MAX_PHOTOS} รูป` : null);
  };

  const removeClosingFile = (index: number) => {
    setClosingFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveExpenses = async (skip: boolean) => {
    if (wizardBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกงานซ่อม');
      return;
    }

    const items: { type: ExpenseDraft['type']; detail: string; amount: number }[] = [];
    if (!skip) {
      for (const item of expenses) {
        const amount = Number(item.amount);
        if (!item.detail.trim()) {
          setError('กรุณาระบุรายละเอียดค่าใช้จ่าย');
          return;
        }
        if (!Number.isFinite(amount) || amount <= 0) {
          setError('กรุณาระบุจำนวนเงินให้มากกว่า 0');
          return;
        }
        items.push({ type: item.type, detail: item.detail.trim(), amount });
      }
      if (items.length === 0) {
        setRepairStep(2);
        return;
      }
    }

    setWizardBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await saveTicketExpenses(ticket.id, skip ? [] : items);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (skip) setExpenses([]);
      router.refresh();
      onUpdated?.({ ...ticket, extraCost: res.extraCost });
      setRepairStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกค่าใช้จ่ายไม่สำเร็จ');
    } finally {
      setWizardBusy(false);
    }
  };

  const handleSaveRepairDetail = async () => {
    if (wizardBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกงานซ่อม');
      return;
    }
    if (!repairDetail.trim()) {
      setError('กรุณาระบุรายละเอียดการซ่อม');
      return;
    }
    setWizardBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await addRepairDetailLog(ticket.id, repairDetail);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({ ...ticket, repairLogs: [...(ticket.repairLogs ?? []), res.log] });
      setRepairStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกรายละเอียดการซ่อมไม่สำเร็จ');
    } finally {
      setWizardBusy(false);
    }
  };

  const handleSaveRepairTeam = async () => {
    if (wizardBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกงานซ่อม');
      return;
    }
    setWizardBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await saveRepairTeam(ticket.id, workingWith, serviceReceiver);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...ticket,
        workingWith: res.workingWith,
        serviceReceiver: res.serviceReceiver,
      });
      setRepairStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกผู้ร่วมงานไม่สำเร็จ');
    } finally {
      setWizardBusy(false);
    }
  };

  const handleSubmitToReporter = async () => {
    if (wizardBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์ส่งงานให้ผู้แจ้ง');
      return;
    }
    if (!canSubmitToReporter) {
      setError('กรุณาบันทึกผลการซ่อมเป็น "ซ่อมเสร็จ" หรือ "ต้องเปลี่ยนใหม่" ก่อนส่งตรวจรับ');
      return;
    }
    if (!hasClosingPhoto) {
      setError('กรุณาแนบรูปหลังซ่อมอย่างน้อย 1 รูปก่อนส่งตรวจรับ');
      return;
    }
    setWizardBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const formData = new FormData();
      closingFiles.forEach((file) => formData.append('photos', file));
      const res = await submitRepairToReporter(ticket.id, formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setClosingFiles([]);
      router.refresh();
      onUpdated?.({
        ...ticket,
        status: res.status,
        photos: [...(ticket.photos ?? []), ...res.photos],
        repairResult:
          ticket.repairResult ?? (ticket.status === 'need_replace' ? 'ต้องเปลี่ยนใหม่' : 'ซ่อมสำเร็จ'),
      });
      setRepairStep(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ส่งงานให้ผู้แจ้งไม่สำเร็จ');
    } finally {
      setWizardBusy(false);
    }
  };

  const handleSaveVendor = async () => {
    if (vendorBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกข้อมูลผู้รับเหมา');
      return;
    }
    if (!vendorName.trim()) {
      setError('กรุณาระบุชื่อผู้รับเหมา');
      return;
    }
    setVendorBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await saveVendorDetails(ticket.id, {
        vendorName,
        vendorPhone,
        appointmentAt: vendorAppointmentAt,
        quoteNo: vendorQuoteNo,
        cost: vendorCost || 0,
        note: vendorNote,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const other = Math.max(
        (ticket.extraCost ?? 0) -
          (ticket.laborCost ?? 0) -
          (ticket.externalServiceCost ?? 0) -
          (ticket.travelCost ?? 0) -
          (ticket.vendorCost ?? 0),
        0
      );
      router.refresh();
      onUpdated?.({
        ...ticket,
        vendorName: res.vendorName,
        vendorPhone: res.vendorPhone,
        vendorAppointmentAt: res.vendorAppointmentAt ?? ticket.vendorAppointmentAt,
        vendorQuoteNo: res.vendorQuoteNo,
        vendorCost: res.vendorCost,
        vendorNote: res.vendorNote,
        extraCost:
          (ticket.laborCost ?? 0) +
          (ticket.externalServiceCost ?? 0) +
          (ticket.travelCost ?? 0) +
          other +
          res.vendorCost,
      });
      setVendorAppointmentAt('');
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกข้อมูลผู้รับเหมาไม่สำเร็จ');
    } finally {
      setVendorBusy(false);
    }
  };

  const handleSaveReplacement = async () => {
    if (replacementBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกรายละเอียดต้องเปลี่ยนใหม่');
      return;
    }
    if (!replacementReason.trim()) {
      setError('กรุณาระบุสาเหตุที่ซ่อมไม่ได้');
      return;
    }
    setReplacementBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await saveReplacementDetails(ticket.id, {
        reason: replacementReason,
        items: replacementItems,
        budget: replacementBudget || 0,
        approver: replacementApprover,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...ticket,
        replacementReason: res.replacementReason,
        replacementItems: res.replacementItems,
        replacementBudget: res.replacementBudget,
        replacementApprover: res.replacementApprover,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกรายละเอียดต้องเปลี่ยนใหม่ไม่สำเร็จ');
    } finally {
      setReplacementBusy(false);
    }
  };

  const handleInspectionSubmit = async () => {
    if (inspectionBusy) return;
    if (!signatureDataUrl) {
      setError('กรุณาลงลายเซ็นผู้แจ้งก่อนยืนยันผลตรวจรับ');
      return;
    }
    if (inspectionChoice === 'rejected' && !inspectionNote.trim()) {
      setError('กรุณาระบุเหตุผลที่ตรวจรับไม่ผ่าน');
      return;
    }
    setInspectionBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const blob = await (await fetch(signatureDataUrl)).blob();
      const formData = new FormData();
      formData.append('result', inspectionChoice);
      formData.append('note', inspectionNote.trim());
      formData.append('signerName', signerName.trim() || ticket.reporterName);
      formData.append('signature', new File([blob], 'signature.png', { type: 'image/png' }));
      const res = await submitReporterInspection(ticket.id, formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...ticket,
        status: res.status,
        queueNo: res.status === 'closed' ? null : ticket.queueNo,
        inspectionResult: res.inspectionResult,
        inspectionNote: res.inspectionNote,
        reporterSignatureUrl: res.signatureUrl,
        reporterSignatureName: res.signerName,
        reporterSignedAt: res.signedAt,
        inspectedAt: res.signedAt,
        closedAt: res.status === 'closed' ? res.signedAt : ticket.closedAt,
        closerName:
          res.status === 'closed'
            ? ticket.closerName || currentUser?.fullName
            : ticket.closerName,
      });
      setSignatureDataUrl(null);
      setInspectionNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกผลตรวจรับไม่สำเร็จ');
    } finally {
      setInspectionBusy(false);
    }
  };

  const handleAccept = async () => {
    if (actionBusy) return;
    if (!canAccept) {
      setError('ไม่มีสิทธิ์รับงาน (ต้องเป็นช่างผู้ซ่อมหรือ Admin)');
      return;
    }
    setActionBusy('accept');
    setError(null);
    setSavedNotice(false);
    try {
      const res = await acceptTicket(ticket.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...ticket,
        technicianId: res.technicianId,
        technicianName: res.technicianName,
        technicianPhone: res.technicianPhone,
        status: res.status,
        acceptedAt: res.acceptedAt ?? ticket.acceptedAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'รับงานไม่สำเร็จ');
    } finally {
      setActionBusy(null);
    }
  };

  const handleAssign = async () => {
    if (actionBusy) return;
    if (!canAssign) {
      setError('ไม่มีสิทธิ์มอบหมายงาน (ต้องเป็น Supervisor หรือ Admin)');
      return;
    }
    if (!technicianId) {
      setError('กรุณาเลือกช่างผู้รับผิดชอบ');
      return;
    }
    setActionBusy('assign');
    setError(null);
    setSavedNotice(false);
    try {
      const res = await assignTicket(ticket.id, technicianId, assignUrgency);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...ticket,
        technicianId: res.technicianId,
        technicianName: res.technicianName,
        technicianPhone: res.technicianPhone,
        urgency: res.urgency,
        status: res.status,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'มอบหมายงานไม่สำเร็จ');
    } finally {
      setActionBusy(null);
    }
  };

  const handleCancel = async () => {
    if (actionBusy) return;
    if (!canCancelDirect && !canRequestCancel) {
      setError('ไม่มีสิทธิ์ยกเลิกใบงาน');
      return;
    }
    if (!cancelReason.trim()) {
      setError('กรุณาระบุเหตุผลการยกเลิก');
      return;
    }
    setActionBusy('cancel');
    setError(null);
    setSavedNotice(false);
    try {
      if (canCancelDirect) {
        const res = await cancelTicket(ticket.id, cancelReason);
        if (!res.ok) {
          setError(res.error);
          return;
        }
        router.refresh();
        onUpdated?.({ ...ticket, status: 'cancelled', queueNo: null });
        return;
      }
      const res = await requestTicketCancel(ticket.id, cancelReason);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCancelReason('');
      router.refresh();
      onUpdated?.({
        ...ticket,
        status: 'pending_cancel',
        cancelRequests: [...(ticket.cancelRequests ?? []), res.request],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : canCancelDirect
            ? 'ยกเลิกใบงานไม่สำเร็จ'
            : 'ส่งคำขอยกเลิกใบงานไม่สำเร็จ'
      );
    } finally {
      setActionBusy(null);
    }
  };

  const handleReviewCancel = async (decision: 'approve' | 'reject') => {
    if (actionBusy || !pendingCancelRequest) return;
    if (!canReviewCancel) {
      setError('เฉพาะ Supervisor เท่านั้นที่อนุมัติหรือไม่อนุมัติคำขอยกเลิกได้');
      return;
    }
    setActionBusy('review');
    setError(null);
    setSavedNotice(false);
    try {
      const res =
        decision === 'approve'
          ? await approveCancelRequest(pendingCancelRequest.id)
          : await rejectCancelRequest(pendingCancelRequest.id);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...ticket,
        status: res.status,
        queueNo: decision === 'approve' ? null : ticket.queueNo,
        cancelRequests: (ticket.cancelRequests ?? []).map((r) =>
          r.id === pendingCancelRequest.id ? res.request : r
        ),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกผลการพิจารณาไม่สำเร็จ');
    } finally {
      setActionBusy(null);
    }
  };

  const handleStatusStep = async (status: TicketStatus) => {
    setStepsAnchor(null);
    if (actionBusy) return;
    if (!canManageStatus) {
      setError('ไม่มีสิทธิ์เปลี่ยนสถานะงาน');
      return;
    }
    if (status === ticket.status) return;
    if (status === 'cancelled') {
      setError('กรุณาใช้ช่อง "ยกเลิกใบงาน" พร้อมระบุเหตุผล');
      return;
    }
    if (status === 'waiting_inspect' || status === 'closed') {
      setError(
        status === 'waiting_inspect'
          ? 'กรุณาส่งตรวจรับผ่านปุ่ม "ยืนยันส่งให้ผู้แจ้ง" หลังจากแนบรูปหลังซ่อม'
          : 'ปิดงานได้จากการลงลายเซ็นตรวจรับของผู้แจ้งเท่านั้น'
      );
      return;
    }
    setActionBusy('status');
    setError(null);
    setSavedNotice(false);
    try {
      const res = await updateTicketStatus(ticket.id, status);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...ticket,
        status,
        repairResult:
          status === 'done'
            ? 'ซ่อมสำเร็จ'
            : status === 'need_replace'
              ? 'ต้องเปลี่ยนใหม่'
              : ticket.repairResult,
        queueNo: ticket.queueNo,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกสถานะไม่สำเร็จ');
    } finally {
      setActionBusy(null);
    }
  };

  const handleSave = async () => {
    if (!ticket || saving) return;
    if (!canEdit) {
      setError('ไม่มีสิทธิ์แก้ไขใบงาน (ต้องเป็นช่างผู้ซ่อมหรือ Admin)');
      return;
    }
    if (ticket.status === 'pending_cancel') {
      setError('ใบงานนี้อยู่ระหว่างรออนุมัติยกเลิก ไม่สามารถแก้ไขได้');
      return;
    }
    if (!form.categoryId) {
      setError('กรุณาเลือกประเภทงาน');
      return;
    }
    if (!form.issue.trim()) {
      setError('กรุณาระบุอาการที่พบ');
      return;
    }

    setSaving(true);
    setError(null);
    setSavedNotice(false);

    try {
      const detailsRes = await updateTicketDetails(ticket.id, {
        categoryId: form.categoryId,
        deviceName: form.deviceName,
        location: form.location,
        zoneId: form.zoneId,
        assetId: '',
        assetCode: form.assetCode,
        breakdownGroup: form.breakdownGroup,
        urgency: form.urgency,
        issue: form.issue,
      });
      if (!detailsRes.ok) {
        setError(detailsRes.error);
        return;
      }

      const selectedCategory = options.categories.find((c) => c.id === form.categoryId);
      const selectedZone = options.zones.find((z) => z.id === form.zoneId);

      const updated: RepairTicket = {
        ...ticket,
        category: (selectedCategory?.name ?? ticket.category) as RepairTicket['category'],
        categoryId: form.categoryId,
        categoryShort: selectedCategory ? selectedCategory.name.slice(0, 2) : ticket.categoryShort,
        deviceName: form.deviceName.trim() || undefined,
        location: form.location.trim(),
        zone: selectedZone?.name,
        zoneId: form.zoneId || undefined,
        assetId: undefined,
        assetCode: form.assetCode.trim() || undefined,
        breakdownGroup: form.breakdownGroup.trim() || undefined,
        urgency: form.urgency as RepairTicket['urgency'],
        issue: form.issue.trim(),
      };

      router.refresh();

      onUpdated?.(updated);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกการแก้ไขไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
    <Drawer
      anchor="right"
      open={Boolean(ticket)}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 560, md: 760, lg: 880 },
          maxWidth: '100vw',
          bgcolor: '#ffffff',
          boxShadow: '-12px 0 40px rgba(6, 61, 34, 0.18)',
        },
      }}
      slotProps={{
        backdrop: { sx: { bgcolor: 'rgba(4, 32, 18, 0.55)' } },
      }}
    >
      {/* Header */}
      {isMobile ? (
        <div className={s.tdTopBar}>
          <button
            type="button"
            className={s.btnIcon}
            onClick={onClose}
            aria-label="ย้อนกลับ"
          >
            <Iconify icon="eva:arrow-ios-back-fill" width={20} />
          </button>
          <div className={s.tdTopTitle}>
            <small>รายละเอียดใบงาน</small>
            <b>{ticket.id}</b>
          </div>
          <button
            type="button"
            className={s.btnIcon}
            onClick={(e) => setStepsAnchor(e.currentTarget)}
            aria-label="เปลี่ยนสถานะงาน"
          >
            <Iconify icon="solar:restart-bold" width={19} />
          </button>
        </div>
      ) : (
        <Box
          sx={{
            position: 'sticky',
            top: 0,
            zIndex: 2,
            bgcolor: '#ffffff',
            px: { xs: 2.5, md: 4 },
            py: 2.25,
            borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          <Typography sx={{ fontSize: 16, fontWeight: 800, color: MC_COLORS.greenDark }}>
            {ticket.id}
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Button
              size="small"
              onClick={(e) => setStepsAnchor(e.currentTarget)}
              endIcon={<Iconify icon="eva:arrow-ios-upward-fill" width={16} />}
              sx={{
                height: 40,
                px: 1.75,
                borderRadius: '10px',
                border: `1px solid ${MC_COLORS.cardBorder}`,
                bgcolor: '#ffffff',
                color: MC_COLORS.textPrimary,
                fontSize: 13.5,
                fontWeight: 700,
                '&:hover': { bgcolor: MC_COLORS.greenSoft },
              }}
            >
              ขั้นตอนช่าง
            </Button>
            <IconButton
              onClick={onClose}
              aria-label="ปิดรายละเอียด"
              sx={{
                width: 40,
                height: 40,
                borderRadius: '10px',
                border: `1px solid ${MC_COLORS.cardBorder}`,
                bgcolor: '#ffffff',
                color: MC_COLORS.textPrimary,
                '&:hover': { bgcolor: MC_COLORS.greenSoft },
              }}
            >
              <Iconify icon="mingcute:close-line" width={20} />
            </IconButton>
          </Stack>
        </Box>
      )}

      <Menu
        anchorEl={stepsAnchor}
        open={Boolean(stepsAnchor)}
        onClose={() => setStepsAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: { mt: 1, minWidth: 240, borderRadius: '12px' } } }}
      >
        <Typography
          sx={{
            px: 2,
            pt: 1,
            pb: 0.75,
            fontSize: 12,
            fontWeight: 700,
            color: MC_COLORS.textSecondary,
          }}
        >
          เปลี่ยนสถานะงาน (ตามขั้นตอน)
        </Typography>
        {!canManageStatus && (
          <Typography sx={{ px: 2, py: 1, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
            บัญชีนี้ไม่มีสิทธิ์เปลี่ยนสถานะงาน
          </Typography>
        )}
        {canManageStatus && STATUS_FLOW[ticket.status].length === 0 && (
          <Typography sx={{ px: 2, py: 1, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
            {ticket.status === 'waiting'
              ? 'กรุณารับงานหรือมอบหมายงานก่อน'
              : ticket.status === 'waiting_inspect'
                ? 'รอผู้แจ้งตรวจรับและลงลายเซ็น'
                : ticket.status === 'pending_cancel'
                  ? 'รอ Supervisor พิจารณาคำขอยกเลิก'
                  : 'ไม่มีขั้นตอนถัดไป'}
          </Typography>
        )}
        {canManageStatus &&
          STATUS_FLOW[ticket.status].map((status) => (
            <MenuItem
              key={status}
              disabled={actionBusy === 'status'}
              onClick={() => handleStatusStep(status)}
              sx={{ fontSize: 14 }}
            >
              {TICKET_STATUS_META[status].label}
            </MenuItem>
          ))}
      </Menu>

      {/* Body */}
      <Box sx={{ px: { xs: 2, md: 4 }, py: { xs: 2, md: 3 }, overflowY: 'auto', flex: 1 }}>
        <Stack spacing={2.25}>
          <Box>
            <StatusPill status={ticket.status} />
            <Typography
              component="h2"
              sx={{
                mt: 1.5,
                fontSize: { xs: 22, md: 26 },
                fontWeight: 700,
                lineHeight: 1.35,
                color: MC_COLORS.textPrimary,
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
              }}
            >
              {ticket.issue}
            </Typography>
          </Box>

          {error && <Alert severity="error">{error}</Alert>}

          {/* Sign to accept job */}
          {isOpenTicket && ticket.status === 'waiting' && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#f3f8f4',
                border: `1px solid ${MC_COLORS.cardBorder}`,
              }}
            >
              <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.greenDark }}>
                ลงชื่อเพื่อรับงาน
              </Typography>
              <Typography sx={{ fontSize: 13.5, color: MC_COLORS.textPrimary, mt: 0.75, mb: 2 }}>
                ระบบจะใช้ชื่อและเบอร์โทรจากบัญชี{' '}
                <Box component="span" sx={{ fontWeight: 700 }}>
                  {currentUser?.fullName ?? '-'}
                </Box>{' '}
                และป้องกันการรับงานซ้ำ
              </Typography>
              <Button
                fullWidth
                onClick={handleAccept}
                disabled={actionBusy === 'accept'}
                startIcon={<Iconify icon="eva:checkmark-fill" width={18} />}
                sx={{
                  ...mcPrimaryBtnSx,
                  py: 1.4,
                  borderRadius: '10px',
                  fontSize: 15,
                }}
              >
                {actionBusy === 'accept' ? 'กำลังรับงาน...' : 'กดรับงานแจ้งซ่อม'}
              </Button>
            </Box>
          )}

          {/* Start repair */}
          {isOpenTicket && ticket.status === 'accepted' && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#f3f8f4',
                border: `1px solid ${MC_COLORS.cardBorder}`,
              }}
            >
              <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.greenDark }}>
                เริ่มดำเนินการซ่อม
              </Typography>
              <Typography sx={{ fontSize: 13.5, color: MC_COLORS.textSecondary, mt: 0.5, mb: 1.75 }}>
                เมื่อรับงานแล้ว กดเริ่มซ่อมเพื่อเข้าสู่ขั้นตอนตรวจสอบและดำเนินการซ่อม
              </Typography>
              <Button
                fullWidth
                onClick={() => handleStatusStep('repairing')}
                disabled={!canManageStatus || actionBusy === 'status'}
                startIcon={<Iconify icon="solar:play-circle-bold" width={18} />}
                sx={{ ...mcPrimaryBtnSx, py: 1.35, borderRadius: '10px', fontSize: 15 }}
              >
                {actionBusy === 'status' ? 'กำลังเปลี่ยนสถานะ...' : 'เริ่มซ่อม'}
              </Button>
            </Box>
          )}

          {/* Repair work wizard (shown after ticket is accepted) */}
          {showRepairWizard && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#f3f8f4',
                border: `1px solid ${MC_COLORS.cardBorder}`,
              }}
            >
              <Typography sx={{ fontSize: 20, fontWeight: 700, color: MC_COLORS.greenDark }}>
                บันทึกงานซ่อม
              </Typography>
              <Typography sx={{ fontSize: 13.5, color: MC_COLORS.textSecondary, mt: 0.5 }}>
                กรอกเฉพาะข้อมูลที่เกี่ยวข้อง ขั้นที่ไม่ต้องบันทึกสามารถกดข้ามได้
              </Typography>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<Iconify icon="solar:inbox-bold" width={18} />}
                onClick={() =>
                  router.push(
                    `/dashboard/maintenance-control/material-request?ticket=${encodeURIComponent(ticket.id)}`
                  )
                }
                sx={{ ...mcOutlinedBtnSx, mt: 1.5, py: 1, borderRadius: '10px' }}
              >
                ขอเบิกอะไหล่ / ดู Material Request ของใบงานนี้
              </Button>
              {ticket.status === 'waiting_parts' && (
                <Alert severity="info" sx={{ mt: 1.25 }}>
                  ใบงานนี้รออะไหล่อยู่ — เมื่ออนุมัติและเบิก ERP สำเร็จ ระบบจะบวกต้นทุนอะไหล่เข้าใบงานและเปลี่ยนสถานะกลับเป็นกำลังซ่อมให้อัตโนมัติ
                </Alert>
              )}

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: { xs: 0.75, md: 1.25 },
                  mt: 1.75,
                }}
              >
                {REPAIR_WIZARD_STEPS.map((stepItem) => {
                  const active = repairStep === stepItem.step;
                  const canGoBack = stepItem.step < repairStep;
                  return (
                    <Box
                      key={stepItem.step}
                      component="button"
                      type="button"
                      onClick={() => setRepairStep(stepItem.step)}
                      disabled={!canGoBack}
                      aria-current={active ? 'step' : undefined}
                      sx={{
                        all: 'unset',
                        boxSizing: 'border-box',
                        cursor: canGoBack ? 'pointer' : 'default',
                        display: 'flex',
                        flexDirection: { xs: 'column', md: 'row' },
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: { xs: 'center', md: 'left' },
                        gap: { xs: 0.75, md: 1.25 },
                        px: { xs: 0.5, md: 1.5 },
                        py: { xs: 0.9, md: 1.25 },
                        minWidth: 0,
                        borderRadius: '12px',
                        border: `1.5px solid ${active ? MC_COLORS.greenPrimary : MC_COLORS.cardBorder}`,
                        bgcolor: active ? '#e8f2ec' : '#ffffff',
                        transition: 'all 0.15s',
                        ...(canGoBack && { '&:hover': { borderColor: MC_COLORS.greenBorder } }),
                      }}
                    >
                      <Box
                        sx={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: { xs: 11.5, md: 12.5 },
                          fontWeight: 800,
                          bgcolor: active ? MC_COLORS.greenPrimary : '#e3efe7',
                          color: active ? '#ffffff' : MC_COLORS.greenText,
                        }}
                      >
                        {stepItem.step}
                      </Box>
                      <Typography
                        component="span"
                        sx={{
                          maxWidth: '100%',
                          fontSize: { xs: 9.5, md: 13.5 },
                          fontWeight: active ? 800 : 600,
                          color: active ? MC_COLORS.textPrimary : MC_COLORS.textSecondary,
                          lineHeight: 1.25,
                          textAlign: 'center',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {stepItem.label}
                      </Typography>
                    </Box>
                  );
                })}
              </Box>

              <Box
                sx={{
                  mt: 1.5,
                  p: { xs: 2, md: 2.25 },
                  borderRadius: '14px',
                  bgcolor: '#f7faf8',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                {repairStep === 1 && (
                  <>
                    <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ mb: 2 }}>
                      <Box
                        sx={{
                          px: 1.25,
                          py: 0.5,
                          borderRadius: 99,
                          bgcolor: MC_COLORS.greenPrimary,
                          color: '#ffffff',
                          fontSize: 11.5,
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          mt: 0.25,
                        }}
                      >
                        ขั้นตอนที่ 1
                      </Box>
                      <Box>
                        <Typography
                          sx={{ fontSize: 17, fontWeight: 700, color: MC_COLORS.textPrimary }}
                        >
                          ค่าใช้จ่ายเพิ่มเติมที่ไม่ใช่สินค้า
                        </Typography>
                        <Typography
                          sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5 }}
                        >
                          ค่าแรง ค่าบริการภายนอก ค่าเดินทาง หรือค่าใช้จ่ายอื่น
                        </Typography>
                      </Box>
                    </Stack>

                    {expenses.length > 0 && (
                      <Stack spacing={1.25} sx={{ mb: 1.75 }}>
                        {expenses.map((item) => (
                          <Grid key={item.key} container spacing={1.25} alignItems="center">
                            <Grid size={{ xs: 12, sm: 3 }}>
                              <Select
                                size="small"
                                fullWidth
                                value={item.type}
                                disabled={!canWorkRepair}
                                onChange={(e) =>
                                  updateExpenseRow(item.key, {
                                    type: e.target.value as ExpenseDraft['type'],
                                  })
                                }
                                sx={selectSx}
                              >
                                {EXPENSE_TYPE_OPTIONS.map((opt) => (
                                  <MenuItem key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </MenuItem>
                                ))}
                              </Select>
                            </Grid>
                            <Grid size={{ xs: 12, sm: 4 }}>
                              <TextField
                                size="small"
                                fullWidth
                                placeholder="รายละเอียดค่าใช้จ่าย"
                                value={item.detail}
                                disabled={!canWorkRepair}
                                onChange={(e) =>
                                  updateExpenseRow(item.key, { detail: e.target.value })
                                }
                                sx={inputSx}
                              />
                            </Grid>
                            <Grid size={{ xs: 10, sm: 3 }}>
                              <TextField
                                size="small"
                                fullWidth
                                type="number"
                                placeholder="จำนวนเงิน"
                                value={item.amount}
                                disabled={!canWorkRepair}
                                onChange={(e) =>
                                  updateExpenseRow(item.key, { amount: e.target.value })
                                }
                                slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
                                sx={inputSx}
                              />
                            </Grid>
                            <Grid size={{ xs: 2, sm: 2 }}>
                              <IconButton
                                onClick={() => removeExpenseRow(item.key)}
                                aria-label="ลบค่าใช้จ่าย"
                                disabled={!canWorkRepair}
                                sx={{ color: '#b42318' }}
                              >
                                <Iconify icon="mingcute:close-line" width={18} />
                              </IconButton>
                            </Grid>
                          </Grid>
                        ))}
                      </Stack>
                    )}

                    <Stack
                      direction="row"
                      spacing={1.25}
                      justifyContent="flex-end"
                      flexWrap="wrap"
                      useFlexGap
                    >
                      {expenses.length > 0 && (
                        <Button
                          onClick={() => handleSaveExpenses(false)}
                          disabled={wizardBusy || !canWorkRepair}
                          sx={{
                            ...mcPrimaryBtnSx,
                            px: 2.5,
                            py: 1.1,
                            borderRadius: '10px',
                            fontSize: 14.5,
                          }}
                        >
                          {wizardBusy ? 'กำลังบันทึก...' : 'บันทึกค่าใช้จ่าย'}
                        </Button>
                      )}
                      <Button
                        onClick={addExpenseRow}
                        disabled={!canWorkRepair}
                        startIcon={<Iconify icon="mingcute:add-line" width={18} />}
                        sx={{
                          ...mcPrimaryBtnSx,
                          px: 2.5,
                          py: 1.1,
                          borderRadius: '10px',
                          fontSize: 14.5,
                        }}
                      >
                        เพิ่มค่าใช้จ่ายรายการใหม่
                      </Button>
                      <Button
                        onClick={() => handleSaveExpenses(true)}
                        disabled={wizardBusy || !canWorkRepair}
                        sx={{
                          borderRadius: '10px',
                          px: 2.5,
                          py: 1.1,
                          fontSize: 14.5,
                          fontWeight: 700,
                          bgcolor: '#ffffff',
                          color: MC_COLORS.textPrimary,
                          border: `1px solid ${MC_COLORS.cardBorder}`,
                          boxShadow: 'none',
                          '&:hover': {
                            bgcolor: MC_COLORS.greenSoft,
                            borderColor: MC_COLORS.greenBorder,
                            boxShadow: 'none',
                          },
                        }}
                      >
                        ไม่มีค่าใช้จ่าย — ข้าม
                      </Button>
                    </Stack>
                  </>
                )}

                {repairStep === 2 && (
                  <>
                    <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ mb: 2 }}>
                      <Box
                        sx={{
                          px: 1.25,
                          py: 0.5,
                          borderRadius: 99,
                          bgcolor: MC_COLORS.greenPrimary,
                          color: '#ffffff',
                          fontSize: 11.5,
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          mt: 0.25,
                        }}
                      >
                        ขั้นตอนที่ 2
                      </Box>
                      <Box>
                        <Typography
                          sx={{ fontSize: 17, fontWeight: 700, color: MC_COLORS.textPrimary }}
                        >
                          รายละเอียดการซ่อม
                        </Typography>
                        <Typography
                          sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5 }}
                        >
                          ระบุสิ่งที่ตรวจพบและวิธีแก้ไข เพื่อบันทึกไว้ในประวัติงาน
                        </Typography>
                      </Box>
                    </Stack>

                    <Typography sx={fieldLabelSx}>รายละเอียดการซ่อม / การแก้ไข</Typography>
                    <TextField
                      fullWidth
                      multiline
                      minRows={4}
                      placeholder="เช่น ตรวจสอบพบสายไฟหลวม ขันแน่นและทดสอบใช้งานปกติ"
                      value={repairDetail}
                      disabled={!canWorkRepair}
                      onChange={(e) => setRepairDetail(e.target.value)}
                      sx={inputSx}
                    />

                    <Stack
                      direction="row"
                      spacing={1.25}
                      justifyContent="flex-end"
                      sx={{ mt: 1.75 }}
                    >
                      <Button
                        onClick={() => setRepairStep(3)}
                        disabled={wizardBusy}
                        sx={{
                          borderRadius: '10px',
                          px: 2.5,
                          py: 1.1,
                          fontSize: 14.5,
                          fontWeight: 700,
                          bgcolor: '#ffffff',
                          color: MC_COLORS.textPrimary,
                          border: `1px solid ${MC_COLORS.cardBorder}`,
                          boxShadow: 'none',
                          '&:hover': {
                            bgcolor: MC_COLORS.greenSoft,
                            borderColor: MC_COLORS.greenBorder,
                            boxShadow: 'none',
                          },
                        }}
                      >
                        ข้าม
                      </Button>
                      <Button
                        onClick={handleSaveRepairDetail}
                        disabled={wizardBusy || !canWorkRepair}
                        sx={{
                          ...mcPrimaryBtnSx,
                          px: 2.5,
                          py: 1.1,
                          borderRadius: '10px',
                          fontSize: 14.5,
                        }}
                      >
                        {wizardBusy ? 'กำลังบันทึก...' : 'บันทึกและไปขั้นตอนที่ 3'}
                      </Button>
                    </Stack>
                  </>
                )}

                {repairStep === 3 && (
                  <>
                    <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ mb: 2 }}>
                      <Box
                        sx={{
                          px: 1.25,
                          py: 0.5,
                          borderRadius: 99,
                          bgcolor: MC_COLORS.greenPrimary,
                          color: '#ffffff',
                          fontSize: 11.5,
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          mt: 0.25,
                        }}
                      >
                        ขั้นตอนที่ 3
                      </Box>
                      <Box>
                        <Typography
                          sx={{ fontSize: 17, fontWeight: 700, color: MC_COLORS.textPrimary }}
                        >
                          ผู้ร่วมงาน
                        </Typography>
                        <Typography
                          sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5 }}
                        >
                          ระบุผู้ปฏิบัติงานร่วมและผู้รับบริการ (ถ้ามี)
                        </Typography>
                      </Box>
                    </Stack>

                    <Grid container spacing={1.75}>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Typography sx={fieldLabelSx}>ผู้ปฏิบัติงานร่วม</Typography>
                        <TextField
                          size="small"
                          fullWidth
                          placeholder="เช่น สมชาย, อนุชา"
                          value={workingWith}
                          disabled={!canWorkRepair}
                          onChange={(e) => setWorkingWith(e.target.value)}
                          sx={inputSx}
                        />
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Typography sx={fieldLabelSx}>ผู้รับบริการ / ผู้ตรวจรับ</Typography>
                        <TextField
                          size="small"
                          fullWidth
                          placeholder="เช่น หัวหน้าแผนก"
                          value={serviceReceiver}
                          disabled={!canWorkRepair}
                          onChange={(e) => setServiceReceiver(e.target.value)}
                          sx={inputSx}
                        />
                      </Grid>
                    </Grid>

                    <Stack
                      direction="row"
                      spacing={1.25}
                      justifyContent="flex-end"
                      sx={{ mt: 1.75 }}
                    >
                      <Button
                        onClick={() => setRepairStep(4)}
                        disabled={wizardBusy}
                        sx={{
                          borderRadius: '10px',
                          px: 2.5,
                          py: 1.1,
                          fontSize: 14.5,
                          fontWeight: 700,
                          bgcolor: '#ffffff',
                          color: MC_COLORS.textPrimary,
                          border: `1px solid ${MC_COLORS.cardBorder}`,
                          boxShadow: 'none',
                          '&:hover': {
                            bgcolor: MC_COLORS.greenSoft,
                            borderColor: MC_COLORS.greenBorder,
                            boxShadow: 'none',
                          },
                        }}
                      >
                        ข้าม
                      </Button>
                      <Button
                        onClick={handleSaveRepairTeam}
                        disabled={wizardBusy || !canWorkRepair}
                        sx={{
                          ...mcPrimaryBtnSx,
                          px: 2.5,
                          py: 1.1,
                          borderRadius: '10px',
                          fontSize: 14.5,
                        }}
                      >
                        {wizardBusy ? 'กำลังบันทึก...' : 'บันทึกและไปขั้นตอนที่ 4'}
                      </Button>
                    </Stack>
                  </>
                )}

                {repairStep === 4 && (
                  <>
                    <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ mb: 2 }}>
                      <Box
                        sx={{
                          px: 1.25,
                          py: 0.5,
                          borderRadius: 99,
                          bgcolor: MC_COLORS.greenPrimary,
                          color: '#ffffff',
                          fontSize: 11.5,
                          fontWeight: 800,
                          whiteSpace: 'nowrap',
                          mt: 0.25,
                        }}
                      >
                        ขั้นตอนที่ 4
                      </Box>
                      <Box>
                        <Typography
                          sx={{ fontSize: 17, fontWeight: 700, color: MC_COLORS.textPrimary }}
                        >
                          ผลการซ่อมและส่งตรวจรับ
                        </Typography>
                        <Typography
                          sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5 }}
                        >
                          ระบุผลการซ่อม แนบรูปหลังซ่อม (บังคับ) แล้วจึงส่งให้ผู้แจ้งตรวจรับ
                        </Typography>
                      </Box>
                    </Stack>

                    <Box
                      sx={{
                        p: 1.75,
                        mb: 1.5,
                        borderRadius: '12px',
                        bgcolor: '#ffffff',
                        border: `1px solid ${MC_COLORS.cardBorder}`,
                      }}
                    >
                      <Typography sx={{ fontSize: 13.5, fontWeight: 700, mb: 0.75 }}>
                        ผลการซ่อม
                      </Typography>
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                        <Button
                          fullWidth
                          onClick={() => handleStatusStep('done')}
                          disabled={
                            !canManageStatus ||
                            actionBusy === 'status' ||
                            ticket.status === 'done' ||
                            !STATUS_FLOW[ticket.status].includes('done')
                          }
                          sx={{
                            ...(ticket.status === 'done' ? mcPrimaryBtnSx : mcOutlinedBtnSx),
                            py: 1.1,
                          }}
                        >
                          ซ่อมสำเร็จ
                        </Button>
                        <Button
                          fullWidth
                          onClick={() => handleStatusStep('need_replace')}
                          disabled={
                            !canManageStatus ||
                            actionBusy === 'status' ||
                            ticket.status === 'need_replace' ||
                            !STATUS_FLOW[ticket.status].includes('need_replace')
                          }
                          sx={{
                            ...(ticket.status === 'need_replace' ? mcPrimaryBtnSx : mcOutlinedBtnSx),
                            py: 1.1,
                          }}
                        >
                          ซ่อมไม่ได้ → ต้องเปลี่ยนใหม่
                        </Button>
                      </Stack>
                      {!canSubmitToReporter && (
                        <Typography sx={{ fontSize: 12.5, color: '#b45309', mt: 1 }}>
                          {ticket.status === 'accepted'
                            ? 'กรุณาเริ่มซ่อมก่อน จึงจะบันทึกผลการซ่อมและส่งตรวจรับได้'
                            : ticket.status === 'waiting_parts' || ticket.status === 'waiting_vendor'
                              ? 'กรุณากลับเข้าสู่สถานะกำลังซ่อมก่อนบันทึกผลการซ่อม'
                              : 'กรุณาเลือกผลการซ่อมด้านบนก่อน จึงจะส่งตรวจรับได้'}
                        </Typography>
                      )}
                      {ticket.status === 'need_replace' && (
                        <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 1 }}>
                          อย่าลืมบันทึกรายละเอียดสาเหตุ/สิ่งที่ต้องเปลี่ยนใหม่ในช่องด้านล่างก่อนส่งตรวจรับ
                        </Typography>
                      )}
                    </Box>

                    <Box
                      sx={{
                        p: 1.75,
                        borderRadius: '12px',
                        bgcolor: '#ffffff',
                        border: `1px solid ${MC_COLORS.cardBorder}`,
                      }}
                    >
                      <Stack spacing={0.9}>
                        <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary }}>
                          ค่าอะไหล่ (Material Request){" "}
                          <Box
                            component="span"
                            sx={{ fontWeight: 700, color: MC_COLORS.textPrimary }}
                          >
                            {Number(ticket.partsCost ?? 0).toLocaleString('th-TH', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{' '}
                            บาท
                          </Box>
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary }}>
                          ค่าใช้จ่ายเพิ่มเติมรวม{' '}
                          <Box
                            component="span"
                            sx={{ fontWeight: 700, color: MC_COLORS.textPrimary }}
                          >
                            {Number(ticket.extraCost ?? 0).toLocaleString('th-TH', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{' '}
                            บาท
                          </Box>
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary }}>
                          รายละเอียดการซ่อม{' '}
                          <Box
                            component="span"
                            sx={{ fontWeight: 600, color: MC_COLORS.textPrimary }}
                          >
                            {repairDetail.trim() ||
                              ticket.repairLogs?.[ticket.repairLogs.length - 1]?.detail ||
                              '-'}
                          </Box>
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary }}>
                          ผู้ปฏิบัติงานร่วม{' '}
                          <Box
                            component="span"
                            sx={{ fontWeight: 600, color: MC_COLORS.textPrimary }}
                          >
                            {workingWith.trim() || ticket.workingWith || 'ไม่มี'}
                          </Box>
                        </Typography>
                        <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary }}>
                          ผู้รับบริการ{' '}
                          <Box
                            component="span"
                            sx={{ fontWeight: 600, color: MC_COLORS.textPrimary }}
                          >
                            {serviceReceiver.trim() || ticket.serviceReceiver || '-'}
                          </Box>
                        </Typography>
                      </Stack>
                    </Box>

                    <Box
                      sx={{
                        mt: 1.75,
                        p: 1.75,
                        borderRadius: '12px',
                        bgcolor: '#ffffff',
                        border: `1px solid ${MC_COLORS.cardBorder}`,
                      }}
                    >
                      <Typography sx={{ fontSize: 14, fontWeight: 700, color: MC_COLORS.textPrimary }}>
                        รูปหลังซ่อม / ปิดงาน (1-{MAX_PHOTOS} รูป)
                      </Typography>
                      <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.25, mb: 1.25 }}>
                        แนบรูปหลักฐานหลังซ่อมเพื่อแสดงในรายงานและประกอบการตรวจรับของผู้แจ้ง
                        {ticket.photos?.some((photo) => photo.type === 'closing_photo')
                          ? ` (มีรูปหลังซ่อมในระบบแล้ว ${ticket.photos.filter((photo) => photo.type === 'closing_photo').length} รูป)`
                          : ''}
                      </Typography>
                      {!hasClosingPhoto && (
                        <Alert severity="warning" sx={{ mb: 1.25 }}>
                          ต้องแนบรูปหลังซ่อมอย่างน้อย 1 รูปก่อนกดส่งตรวจรับ
                        </Alert>
                      )}
                      <input
                        ref={closingGalleryRef}
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: 'none' }}
                        onChange={(e) => handleClosingFilesPicked(e.target.files)}
                      />
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                        <Button
                          fullWidth
                          variant="contained"
                          startIcon={<Iconify icon="solar:camera-add-bold" width={18} />}
                          onClick={() => setClosingCameraOpen(true)}
                          disabled={!canWorkRepair}
                          sx={{ ...mcDarkBtnSx, py: 1.1, borderRadius: '10px' }}
                        >
                          เปิดกล้องถ่ายรูป
                        </Button>
                        <Button
                          fullWidth
                          variant="outlined"
                          startIcon={<Iconify icon="solar:gallery-add-bold" width={18} />}
                          onClick={() => closingGalleryRef.current?.click()}
                          disabled={!canWorkRepair}
                          sx={{ ...mcOutlinedBtnSx, py: 1.1, borderRadius: '10px' }}
                        >
                          เลือกจากเครื่อง
                        </Button>
                      </Stack>
                      <PhotoAttachmentGrid
                        files={closingFiles}
                        onRemove={removeClosingFile}
                        removeAriaLabel="ลบรูปปิดงาน"
                        sx={{ mt: 1.5 }}
                      />
                    </Box>

                    <Stack
                      direction="row"
                      spacing={1.25}
                      justifyContent="flex-end"
                      sx={{ mt: 1.75 }}
                    >
                      <Button
                        onClick={() => setRepairStep(3)}
                        disabled={wizardBusy}
                        sx={{
                          borderRadius: '10px',
                          px: 2.5,
                          py: 1.1,
                          fontSize: 14.5,
                          fontWeight: 700,
                          bgcolor: '#ffffff',
                          color: MC_COLORS.textPrimary,
                          border: `1px solid ${MC_COLORS.cardBorder}`,
                          boxShadow: 'none',
                          '&:hover': {
                            bgcolor: MC_COLORS.greenSoft,
                            borderColor: MC_COLORS.greenBorder,
                            boxShadow: 'none',
                          },
                        }}
                      >
                        ย้อนกลับ
                      </Button>
                      <Button
                        onClick={handleSubmitToReporter}
                        disabled={
                          wizardBusy ||
                          !canWorkRepair ||
                          !canSubmitToReporter ||
                          !hasClosingPhoto
                        }
                        sx={{
                          ...mcPrimaryBtnSx,
                          px: 2.5,
                          py: 1.1,
                          borderRadius: '10px',
                          fontSize: 14.5,
                        }}
                      >
                        {wizardBusy ? 'กำลังส่ง...' : 'ยืนยันส่งให้ผู้แจ้ง'}
                      </Button>
                    </Stack>
                  </>
                )}
              </Box>
            </Box>
          )}

          {/* Vendor coordination */}
          {isOpenTicket && !isOnHold && (ticket.status === 'waiting_vendor' || ticket.vendorName) && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#f3f8f4',
                border: `1px solid ${MC_COLORS.cardBorder}`,
              }}
            >
              <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.greenDark }}>
                ประสานงานผู้รับเหมากายนอก
              </Typography>
              <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary, mt: 0.5, mb: 1.75 }}>
                เก็บข้อมูลผู้รับเหมา นัดหมาย ใบเสนอราคา และค่าบริการ เพื่อใช้ประกอบการกลับเข้าสู่การซ่อม
              </Typography>
              <Grid container spacing={1.75}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>ชื่อผู้รับเหมา</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="เช่น บริษัท เอ็นจิเนียริ่ง จำกัด"
                    value={vendorName}
                    disabled={!canWorkRepair}
                    onChange={(e) => setVendorName(e.target.value)}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>เบอร์ติดต่อ</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="เช่น 081-234-5678"
                    value={vendorPhone}
                    disabled={!canWorkRepair}
                    onChange={(e) => setVendorPhone(e.target.value)}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>วันที่นัดหมาย</Typography>
                  <ThaiDatePicker
                    mode="datetime"
                    size="small"
                    fullWidth
                    clearable
                    value={vendorAppointmentAt}
                    disabled={!canWorkRepair}
                    onChange={setVendorAppointmentAt}
                    sx={inputSx}
                  />
                  {ticket.vendorAppointmentAt && (
                    <Typography sx={{ fontSize: 11.5, color: MC_COLORS.textMuted, mt: 0.5 }}>
                      บันทึกไว้: {ticket.vendorAppointmentAt}
                    </Typography>
                  )}
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>เลขที่ใบเสนอราคา</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="เช่น QT-2026-001"
                    value={vendorQuoteNo}
                    disabled={!canWorkRepair}
                    onChange={(e) => setVendorQuoteNo(e.target.value)}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>ค่าบริการผู้รับเหมา (บาท)</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    type="number"
                    placeholder="0.00"
                    value={vendorCost}
                    disabled={!canWorkRepair}
                    onChange={(e) => setVendorCost(e.target.value)}
                    slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>หมายเหตุ</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="รายละเอียดการประสานงาน"
                    value={vendorNote}
                    disabled={!canWorkRepair}
                    onChange={(e) => setVendorNote(e.target.value)}
                    sx={inputSx}
                  />
                </Grid>
              </Grid>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.25}
                justifyContent="flex-end"
                sx={{ mt: 1.75 }}
              >
                {ticket.status === 'waiting_vendor' && (
                  <Button
                    onClick={() => handleStatusStep('repairing')}
                    disabled={!canManageStatus || actionBusy === 'status'}
                    sx={mcOutlinedBtnSx}
                  >
                    กลับเข้าสู่การซ่อม
                  </Button>
                )}
                <Button
                  onClick={handleSaveVendor}
                  disabled={vendorBusy || !canWorkRepair}
                  sx={mcPrimaryBtnSx}
                >
                  {vendorBusy ? 'กำลังบันทึก...' : 'บันทึกข้อมูลผู้รับเหมา'}
                </Button>
              </Stack>
            </Box>
          )}

          {/* Need replace details */}
          {isOpenTicket && ticket.status === 'need_replace' && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#fff7f8',
                border: '1px solid #fecdd3',
              }}
            >
              <Typography sx={{ fontSize: 18, fontWeight: 700, color: '#9f1239' }}>
                รายละเอียดงานที่ต้องเปลี่ยนใหม่
              </Typography>
              <Typography sx={{ fontSize: 13, color: '#9f1239', mt: 0.5, mb: 1.75 }}>
                ระบุสาเหตุที่ซ่อมไม่ได้ อุปกรณ์/อะไหล่ที่ต้องเปลี่ยน งบประมาณ และผู้อนุมัติ
              </Typography>
              <Grid container spacing={1.75}>
                <Grid size={{ xs: 12 }}>
                  <Typography sx={fieldLabelSx}>สาเหตุที่ซ่อมไม่ได้</Typography>
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    placeholder="เช่น แผงวงจรหลักเสียหายและไม่มีอะไหล่รองรับ"
                    value={replacementReason}
                    disabled={!canWorkRepair}
                    onChange={(e) => setReplacementReason(e.target.value)}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Typography sx={fieldLabelSx}>อุปกรณ์ / อะไหล่ที่ต้องเปลี่ยน</Typography>
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    placeholder="ระบุรายการและจำนวน"
                    value={replacementItems}
                    disabled={!canWorkRepair}
                    onChange={(e) => setReplacementItems(e.target.value)}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>งบประมาณ (บาท)</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    type="number"
                    placeholder="0.00"
                    value={replacementBudget}
                    disabled={!canWorkRepair}
                    onChange={(e) => setReplacementBudget(e.target.value)}
                    slotProps={{ htmlInput: { min: 0, step: '0.01' } }}
                    sx={inputSx}
                  />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>ผู้อนุมัติ</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    placeholder="ชื่อผู้อนุมัติ/หัวหน้าแผนก"
                    value={replacementApprover}
                    disabled={!canWorkRepair}
                    onChange={(e) => setReplacementApprover(e.target.value)}
                    sx={inputSx}
                  />
                </Grid>
              </Grid>
              <Button
                onClick={handleSaveReplacement}
                disabled={replacementBusy || !canWorkRepair}
                sx={{ ...mcPrimaryBtnSx, mt: 1.75 }}
              >
                {replacementBusy ? 'กำลังบันทึก...' : 'บันทึกรายละเอียดต้องเปลี่ยนใหม่'}
              </Button>
            </Box>
          )}

          {/* Reporter inspection / signature */}
          {isOpenTicket && ticket.status === 'waiting_inspect' && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#f0fdfa',
                border: '1px solid #99f6e4',
              }}
            >
              <Typography sx={{ fontSize: 19, fontWeight: 700, color: '#0f766e' }}>
                ผู้แจ้งตรวจรับและลงลายเซ็น
              </Typography>
              <Typography sx={{ fontSize: 13.5, color: MC_COLORS.textSecondary, mt: 0.5, mb: 1.75 }}>
                ตรวจสอบงานซ่อมและรูปหลังซ่อม หากผ่านให้ลงลายเซ็นเพื่อปิดงานอัตโนมัติ
                หากไม่ผ่านระบบจะส่งกลับไปซ่อมต่อ
              </Typography>

              {!canInspect ? (
                <Alert severity="info">
                  รอผู้แจ้ง ({ticket.reporterName}) ลงลายเซ็นตรวจรับ — บัญชีนี้ดูได้อย่างเดียว
                </Alert>
              ) : (
                <>
                  <Typography sx={fieldLabelSx}>ผลการตรวจรับ</Typography>
                  <Stack direction="row" spacing={{ xs: 1, sm: 1.25 }} sx={{ mb: 1.75 }}>
                    <Button
                      fullWidth
                      onClick={() => setInspectionChoice('accepted')}
                      variant={inspectionChoice === 'accepted' ? 'contained' : 'outlined'}
                      sx={{
                        ...(inspectionChoice === 'accepted' ? mcPrimaryBtnSx : mcOutlinedBtnSx),
                        minWidth: 0,
                        px: { xs: 1, sm: 2 },
                        fontSize: { xs: 12, sm: 14 },
                        lineHeight: 1.3,
                      }}
                    >
                      ตรวจรับผ่าน — ปิดงาน
                    </Button>
                    <Button
                      fullWidth
                      onClick={() => setInspectionChoice('rejected')}
                      variant={inspectionChoice === 'rejected' ? 'contained' : 'outlined'}
                      sx={{
                        ...(inspectionChoice === 'rejected' ? mcPrimaryBtnSx : mcOutlinedBtnSx),
                        ...(inspectionChoice === 'rejected' ? { bgcolor: '#b42318', color: '#fff', '&:hover': { bgcolor: '#971b12' } } : {}),
                        minWidth: 0,
                        px: { xs: 1, sm: 2 },
                        fontSize: { xs: 12, sm: 14 },
                        lineHeight: 1.3,
                      }}
                    >
                      ไม่ผ่าน — ส่งกลับซ่อม
                    </Button>
                  </Stack>

                  <Typography sx={fieldLabelSx}>ชื่อผู้ลงลายเซ็น</Typography>
                  <TextField
                    size="small"
                    fullWidth
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    sx={{ ...inputSx, mb: 1.75 }}
                  />

                  <Typography sx={fieldLabelSx}>ลายเซ็นผู้แจ้ง (วาดในกรอบ)</Typography>
                  <SignaturePad
                    key={ticket.id}
                    value={signatureDataUrl}
                    onChange={setSignatureDataUrl}
                    disabled={inspectionBusy}
                    placeholder="ลงลายมือชื่อผู้แจ้งในกรอบนี้"
                  />

                  <Typography sx={{ ...fieldLabelSx, mt: 1.5 }}>
                    {inspectionChoice === 'rejected' ? 'เหตุผลที่ตรวจรับไม่ผ่าน (จำเป็น)' : 'หมายเหตุ (ถ้ามี)'}
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    placeholder={
                      inspectionChoice === 'rejected'
                        ? 'ระบุสิ่งที่ต้องแก้ไขเพิ่มเติม'
                        : 'เช่น ตรวจสอบการทำงานแล้วปกติ'
                    }
                    value={inspectionNote}
                    onChange={(e) => setInspectionNote(e.target.value)}
                    sx={inputSx}
                  />

                  <Button
                    fullWidth
                    onClick={handleInspectionSubmit}
                    disabled={inspectionBusy || !signatureDataUrl}
                    sx={{ ...mcPrimaryBtnSx, mt: 1.75, py: 1.35, borderRadius: '10px', fontSize: 15 }}
                  >
                    {inspectionBusy
                      ? 'กำลังบันทึกผลตรวจรับ...'
                      : inspectionChoice === 'accepted'
                        ? 'ยืนยันตรวจรับและปิดงาน'
                        : 'ยืนยันไม่ผ่านและส่งกลับซ่อม'}
                  </Button>
                </>
              )}
            </Box>
          )}

          {/* Supervisor assignment */}
          {isOpenTicket && !isOnHold && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#f3f8f4',
                border: `1px solid ${MC_COLORS.cardBorder}`,
              }}
            >
              <Typography
                sx={{ fontSize: 13.5, fontWeight: 700, color: MC_COLORS.greenText }}
              >
                ผู้ดูแลงาน
              </Typography>
              <Typography sx={{ fontSize: 18, color: MC_COLORS.textPrimary, mt: 0.5, mb: 1.75 }}>
                มอบหมายงานและกำหนดความเร่งด่วน
              </Typography>
              <Button
                fullWidth
                onClick={handleAssign}
                disabled={!canAssignNow}
                sx={{
                  py: 1.35,
                  borderRadius: '10px',
                  fontSize: 15,
                  fontWeight: 700,
                  boxShadow: 'none',
                  bgcolor: canAssignNow ? MC_COLORS.greenPrimary : '#e3efe7',
                  color: canAssignNow ? '#ffffff' : '#2f5543',
                  '&:hover': {
                    bgcolor: canAssignNow ? MC_COLORS.greenHover : '#e3efe7',
                    boxShadow: 'none',
                  },
                  '&.Mui-disabled': {
                    bgcolor: '#e3efe7',
                    color: '#2f5543',
                    opacity: 1,
                  },
                }}
              >
                {actionBusy === 'assign' ? 'กำลังมอบหมาย...' : 'มอบหมายงาน'}
              </Button>
              <Grid container spacing={1.75} sx={{ mt: 1.5 }}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>ช่างผู้รับผิดชอบ</Typography>
                  <Select
                    size="small"
                    fullWidth
                    displayEmpty
                    value={technicianId}
                    disabled={!canAssign}
                    onChange={(e) => setTechnicianId(e.target.value)}
                    sx={selectSx}
                  >
                    <MenuItem value="">เลือกช่าง</MenuItem>
                    {options.technicians.map((tech) => (
                      <MenuItem key={tech.id} value={tech.id}>
                        {tech.name}
                      </MenuItem>
                    ))}
                  </Select>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography sx={fieldLabelSx}>ความเร่งด่วน</Typography>
                  <Select
                    size="small"
                    fullWidth
                    value={assignUrgency}
                    disabled={!canAssign}
                    onChange={(e) => setAssignUrgency(e.target.value)}
                    sx={selectSx}
                  >
                    <MenuItem value="ปกติ">ปกติ</MenuItem>
                    <MenuItem value="เร่งด่วน">เร่งด่วน</MenuItem>
                    <MenuItem value="วิกฤต">วิกฤต</MenuItem>
                  </Select>
                </Grid>
              </Grid>
            </Box>
          )}

          {/* Duration highlight */}
          <Box
            sx={{
              display: 'flex',
              alignItems: 'stretch',
              borderRadius: '16px',
              bgcolor: '#eef5f0',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ width: 5, bgcolor: MC_COLORS.greenPrimary, flexShrink: 0 }} />
            <Box sx={{ px: 2.5, py: 2.25 }}>
              <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, fontWeight: 600 }}>
                ระยะเวลาดำเนินการ
              </Typography>
              <Typography sx={{ fontSize: 28, fontWeight: 800, color: MC_COLORS.greenDark, lineHeight: 1.25 }}>
                {ticket.durationText}
              </Typography>
              <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                เริ่มแจ้ง {ticket.createdAt}
              </Typography>
            </Box>
          </Box>

          {/* Detail grid */}
          <Grid container spacing={{ xs: 2, md: 2.5 }} rowSpacing={2.25}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ประเภทงาน</Typography>
              <Typography sx={fieldValueSx}>{ticket.category}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ส่วนงานรับผิดชอบ</Typography>
              <Typography sx={fieldValueSx}>{ticket.section}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>สถานที่ (สาขา)</Typography>
              <Typography sx={fieldValueSx}>{ticket.location || '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>โซน</Typography>
              <Typography sx={fieldValueSx}>{ticket.zone || '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ผู้แจ้ง</Typography>
              <Typography sx={fieldValueSx}>{ticket.reporterName}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>แผนก</Typography>
              <Typography sx={fieldValueSx}>{ticket.reporterDept || '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>เบอร์โทรผู้แจ้ง</Typography>
              <Typography sx={fieldValueSx}>{ticket.reporterPhone ?? '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ช่างผู้รับงาน</Typography>
              <Typography sx={fieldValueSx}>{technicianDisplay}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>เบอร์โทรช่าง</Typography>
              <Typography sx={fieldValueSx}>{ticket.technicianPhone ?? '-'}</Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Typography sx={fieldLabelSx}>ระดับ</Typography>
              <Typography sx={fieldValueSx}>{ticket.urgency ?? 'ปกติ'}</Typography>
            </Grid>
          </Grid>

          <Divider />

          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 15, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 0.5 }}>
              ปัญหาที่พบ
            </Typography>
            <Typography
              sx={{
                fontSize: 14.5,
                color: MC_COLORS.textPrimary,
                lineHeight: 1.6,
                overflowWrap: 'anywhere',
                wordBreak: 'break-word',
              }}
            >
              {ticket.issue}
            </Typography>
          </Box>

          {/* Latest update */}
          {ticket.status !== 'waiting' && ticket.status !== 'cancelled' && (
            <Box
              sx={{
                display: 'flex',
                alignItems: 'stretch',
                borderRadius: '12px',
                bgcolor: '#eef5f0',
                overflow: 'hidden',
              }}
            >
              <Box sx={{ width: 4, bgcolor: MC_COLORS.greenPrimary, flexShrink: 0 }} />
              <Box sx={{ px: 2.25, py: 1.75 }}>
                <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: MC_COLORS.textPrimary }}>
                  อัปเดตล่าสุดโดย {lastUpdatedBy}
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                  {lastUpdatedAt}
                </Typography>
              </Box>
            </Box>
          )}

          {/* Admin edit card */}
          {!isActiveRepair && (
          <Box
            sx={{
              p: { xs: 2.25, md: 2.75 },
              borderRadius: '16px',
              bgcolor: '#f3f8f4',
              border: `1px solid ${MC_COLORS.cardBorder}`,
            }}
          >
            <Grid container spacing={1.75} alignItems="flex-start">
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary }}>
                  Admin แก้ไขข้อมูลเอกสาร
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5 }}>
                  การเปลี่ยนสถานะต้องผ่านขั้นตอนงานช่างเพื่อให้มีประวัติครบถ้วน
                </Typography>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>ประเภทงาน</Typography>
                <Select
                  size="small"
                  fullWidth
                  value={form.categoryId}
                  onChange={(e) => setForm((prev) => ({ ...prev, categoryId: e.target.value }))}
                  disabled={!canEditNow || optionsLoading}
                  sx={selectSx}
                >
                  {options.categories.length === 0 && (
                    <MenuItem value="">{optionsLoading ? 'กำลังโหลด...' : 'ไม่มีข้อมูล'}</MenuItem>
                  )}
                  {options.categories.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.name}
                    </MenuItem>
                  ))}
                </Select>
              </Grid>
            </Grid>

            {!canEdit && (
              <Alert severity="info" sx={{ mt: 2 }}>
                บัญชีนี้ดูข้อมูลได้อย่างเดียว (แก้ไขได้เฉพาะช่างผู้ซ่อมหรือ Admin)
              </Alert>
            )}
            {canEdit && isOnHold && (
              <Alert severity="warning" sx={{ mt: 2 }}>
                ใบงานนี้อยู่ระหว่างรออนุมัติยกเลิก แก้ไขไม่ได้จนกว่า Supervisor จะพิจารณา
              </Alert>
            )}

            <Grid container spacing={1.75} sx={{ mt: 0.25 }}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>ชื่ออุปกรณ์</Typography>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="-"
                  value={form.deviceName}
                  disabled={!canEditNow}
                  onChange={(e) => setForm((prev) => ({ ...prev, deviceName: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>สถานที่ (สาขา)</Typography>
                {/* freeSolo: older tickets hold places that are not branches. */}
                <Autocomplete
                  freeSolo
                  fullWidth
                  size="small"
                  options={ALL_BRANCHES}
                  value={form.location || null}
                  inputValue={form.location}
                  disabled={!canEditNow}
                  onInputChange={(_, value) => setForm((prev) => ({ ...prev, location: value }))}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="พิมพ์ค้นหาหรือเลือกสาขา"
                      inputProps={{ ...params.inputProps, 'aria-label': 'สถานที่ (สาขา)' }}
                      sx={inputSx}
                    />
                  )}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>โซน</Typography>
                <Select
                  size="small"
                  fullWidth
                  displayEmpty
                  value={form.zoneId}
                  disabled={!canEditNow || optionsLoading}
                  onChange={(e) => setForm((prev) => ({ ...prev, zoneId: e.target.value }))}
                  sx={selectSx}
                >
                  <MenuItem value="">-</MenuItem>
                  {options.zones.map((z) => (
                    <MenuItem key={z.id} value={z.id}>
                      {z.name}
                    </MenuItem>
                  ))}
                </Select>
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>Machine / Asset Code</Typography>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="เช่น SRM-01"
                  value={form.assetCode}
                  disabled={!canEditNow}
                  onChange={(e) => setForm((prev) => ({ ...prev, assetCode: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>

              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>กลุ่ม Breakdown</Typography>
                <TextField
                  size="small"
                  fullWidth
                  placeholder="เช่น Brake Fault / Motor Trip"
                  value={form.breakdownGroup}
                  disabled={!canEditNow}
                  onChange={(e) => setForm((prev) => ({ ...prev, breakdownGroup: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Typography sx={fieldLabelSx}>ระดับความเร่งด่วน</Typography>
                <Select
                  size="small"
                  fullWidth
                  value={form.urgency}
                  disabled={!canEditNow}
                  onChange={(e) => setForm((prev) => ({ ...prev, urgency: e.target.value }))}
                  sx={selectSx}
                >
                  <MenuItem value="ปกติ">ปกติ</MenuItem>
                  <MenuItem value="เร่งด่วน">เร่งด่วน</MenuItem>
                  <MenuItem value="วิกฤต">วิกฤต</MenuItem>
                </Select>
              </Grid>

              <Grid size={{ xs: 12 }}>
                <Typography sx={fieldLabelSx}>อาการที่พบ</Typography>
                <TextField
                  fullWidth
                  multiline
                  minRows={3}
                  value={form.issue}
                  disabled={!canEditNow}
                  onChange={(e) => setForm((prev) => ({ ...prev, issue: e.target.value }))}
                  sx={inputSx}
                />
              </Grid>
            </Grid>

            <Button
              fullWidth
              onClick={handleSave}
              disabled={!canEditNow || saving}
              sx={{
                ...mcPrimaryBtnSx,
                mt: 2,
                py: 1.4,
                borderRadius: '10px',
                fontSize: 15,
              }}
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไขเอกสาร'}
            </Button>
            {savedNotice && (
              <Typography sx={{ mt: 1, fontSize: 12.5, fontWeight: 600, color: MC_COLORS.greenText, textAlign: 'center' }}>
                บันทึกการแก้ไขเอกสารแล้ว
              </Typography>
            )}
          </Box>
          )}

          {/* Cancel ticket: supervisor cancels at once, others ask a supervisor */}
          {isOpenTicket && (
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: '#fdf3f3',
                border: '1px solid #f3c9c9',
              }}
            >
              <Typography sx={{ fontSize: 18, fontWeight: 700, color: '#b42318' }}>
                {isOnHold
                  ? 'รออนุมัติยกเลิกใบงาน'
                  : canRequestCancel
                    ? 'ส่งคำขอยกเลิกใบงาน'
                    : 'ยกเลิกใบงาน'}
              </Typography>

              {isOnHold ? (
                <>
                  <Typography sx={{ fontSize: 12.5, color: '#b42318', mt: 0.5, mb: 1.5 }}>
                    ใบงานถูกพักไว้ระหว่างรอ Supervisor พิจารณา อนุมัติแล้วใบงานจะเป็น
                    &quot;ยกเลิกงาน&quot; ไม่อนุมัติจะกลับไปดำเนินการซ่อมต่อในสถานะเดิม
                  </Typography>
                  {pendingCancelRequest && (
                    <Box
                      sx={{
                        p: 1.5,
                        borderRadius: '12px',
                        bgcolor: '#ffffff',
                        border: '1px solid #f3c9c9',
                      }}
                    >
                      <Typography sx={fieldLabelSx}>เหตุผลที่ขอยกเลิก</Typography>
                      <Typography sx={{ ...fieldValueSx, whiteSpace: 'pre-wrap' }}>
                        {pendingCancelRequest.reason}
                      </Typography>
                      <Typography sx={{ mt: 1, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                        ส่งโดย {pendingCancelRequest.requestedByName} ·{' '}
                        {pendingCancelRequest.requestedAt} · สถานะก่อนพัก{' '}
                        {TICKET_STATUS_META[pendingCancelRequest.previousStatus].label}
                      </Typography>
                    </Box>
                  )}
                  {canReviewCancel ? (
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{ mt: 1.75 }}>
                      <Button
                        fullWidth
                        onClick={() => handleReviewCancel('approve')}
                        disabled={!pendingCancelRequest || actionBusy === 'review'}
                        sx={{
                          py: 1.25,
                          borderRadius: '10px',
                          fontSize: 15,
                          fontWeight: 700,
                          bgcolor: '#b42318',
                          color: '#ffffff',
                          '&:hover': { bgcolor: '#971b12' },
                          '&.Mui-disabled': { bgcolor: '#e3efe7', color: '#2f5543' },
                        }}
                      >
                        {actionBusy === 'review' ? 'กำลังบันทึก...' : 'อนุมัติยกเลิก'}
                      </Button>
                      <Button
                        fullWidth
                        onClick={() => handleReviewCancel('reject')}
                        disabled={!pendingCancelRequest || actionBusy === 'review'}
                        sx={{ ...mcOutlinedBtnSx, py: 1.25, fontSize: 15 }}
                      >
                        ไม่อนุมัติ
                      </Button>
                    </Stack>
                  ) : (
                    <Typography sx={{ mt: 1.5, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                      รอ Supervisor อนุมัติหรือไม่อนุมัติคำขอนี้
                    </Typography>
                  )}
                </>
              ) : (
                <>
                  <Typography sx={{ fontSize: 12.5, color: '#b42318', mt: 0.5, mb: 1.75 }}>
                    {canCancelDirect
                      ? 'Supervisor ยกเลิกได้ทันที ใบงานจะไม่ถูกลบ และระบบจะบันทึกผู้ยกเลิก วันเวลา และเหตุผลไว้ในประวัติ'
                      : canRequestCancel
                        ? 'คำขอจะถูกส่งให้ Supervisor อนุมัติก่อน ระหว่างรออนุมัติใบงานจะถูกพักไว้'
                        : 'เฉพาะ Supervisor ยกเลิกใบงานได้ทันที ช่างผู้ซ่อมหรือ Admin ส่งคำขอยกเลิกได้'}
                  </Typography>
                  {lastCancelRequest?.status === 'rejected' && (
                    <Alert severity="info" sx={{ mb: 1.5 }}>
                      คำขอยกเลิกครั้งล่าสุดไม่ได้รับอนุมัติ
                      {lastCancelRequest.reviewedByName
                        ? ` โดย ${lastCancelRequest.reviewedByName}`
                        : ''}
                      {lastCancelRequest.reviewedAt ? ` (${lastCancelRequest.reviewedAt})` : ''}
                    </Alert>
                  )}
                  <Typography
                    sx={{ fontSize: 14, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 0.75 }}
                  >
                    เหตุผลการยกเลิก
                  </Typography>
                  <TextField
                    fullWidth
                    multiline
                    minRows={3}
                    placeholder="ระบุเหตุผลการยกเลิกงาน"
                    value={cancelReason}
                    disabled={!canCancelDirect && !canRequestCancel}
                    onChange={(e) => setCancelReason(e.target.value)}
                    sx={inputSx}
                  />
                  <Button
                    fullWidth
                    onClick={handleCancel}
                    disabled={!canCancelNow}
                    sx={{
                      mt: 1.75,
                      py: 1.35,
                      borderRadius: '10px',
                      fontSize: 15,
                      fontWeight: 700,
                      boxShadow: 'none',
                      bgcolor: canCancelNow ? '#b42318' : '#e3efe7',
                      color: canCancelNow ? '#ffffff' : '#2f5543',
                      '&:hover': {
                        bgcolor: canCancelNow ? '#971b12' : '#e3efe7',
                        boxShadow: 'none',
                      },
                      '&.Mui-disabled': {
                        bgcolor: '#e3efe7',
                        color: '#2f5543',
                        opacity: 1,
                      },
                    }}
                  >
                    {actionBusy === 'cancel'
                      ? canCancelDirect
                        ? 'กำลังยกเลิก...'
                        : 'กำลังส่งคำขอ...'
                      : canCancelDirect
                        ? 'ยืนยันยกเลิกงาน'
                        : 'ส่งคำขอยกเลิกใบงาน'}
                  </Button>
                </>
              )}
            </Box>
          )}

          {/* Technician repair log */}
          {!showRepairWizard && (
          <Box
            sx={{
              borderRadius: '16px',
              bgcolor: '#f3f8f4',
              border: `1px solid ${MC_COLORS.cardBorder}`,
              overflow: 'hidden',
            }}
          >
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="flex-start"
              spacing={2}
              sx={{ px: { xs: 2.25, md: 2.75 }, py: 2.25 }}
            >
              <Box>
                <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary }}>
                  บันทึกการซ่อมโดยช่าง
                </Typography>
                <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.5 }}>
                  การตรวจสอบ · การแก้ไข · อะไหล่ที่เปลี่ยน
                </Typography>
              </Box>
              <Box
                sx={{
                  px: 1.5,
                  py: 0.5,
                  borderRadius: 99,
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                  fontSize: 12,
                  fontWeight: 700,
                  color: MC_COLORS.textPrimary,
                  whiteSpace: 'nowrap',
                }}
              >
                {ticket.repairLogs?.length ?? 0} บันทึก
              </Box>
            </Stack>

            <Box
              sx={{
                px: { xs: 2.25, md: 2.75 },
                py: 1.5,
                bgcolor: '#ffffff',
                borderTop: `1px solid ${MC_COLORS.cardBorder}`,
                borderBottom: `1px solid ${MC_COLORS.cardBorder}`,
                fontSize: 12.5,
                color: MC_COLORS.textPrimary,
              }}
            >
              ดูสถานะและประวัติได้ทุกคน · การอัปเดตสงวนให้ช่างผู้รับผิดชอบ ผู้ปฏิบัติงานร่วม และ Admin
            </Box>

            <Box sx={{ px: { xs: 2.25, md: 2.75 }, py: 2.25 }}>
              <Typography sx={{ fontSize: 14.5, fontWeight: 600, color: MC_COLORS.textPrimary, mb: 1.5 }}>
                ประวัติการตรวจสอบและแก้ไข
              </Typography>

              {(ticket.repairLogs?.length ?? 0) === 0 ? (
                <Box
                  sx={{
                    py: 3,
                    px: 2,
                    borderRadius: '12px',
                    bgcolor: '#ffffff',
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                    textAlign: 'center',
                    fontSize: 13.5,
                    color: MC_COLORS.textSecondary,
                  }}
                >
                  ยังไม่มีบันทึกการตรวจสอบหรือการแก้ไข
                </Box>
              ) : (
                <Stack spacing={1.25}>
                  {ticket.repairLogs?.map((log) => (
                    <Box
                      key={log.id}
                      sx={{
                        p: 1.75,
                        borderRadius: '12px',
                        bgcolor: '#ffffff',
                        border: `1px solid ${MC_COLORS.cardBorder}`,
                      }}
                    >
                      <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>{log.by}</Typography>
                      <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                        {log.at}
                      </Typography>
                      <Typography sx={{ fontSize: 13.5, mt: 0.75 }}>{log.detail}</Typography>
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          </Box>
          )}

          {/* Closing evidence */}
          {ticket.status !== 'waiting_parts' && (
          <Box
            sx={{
              p: { xs: 2.25, md: 2.75 },
              mb: 1,
              borderRadius: '16px',
              bgcolor: '#f3f8f4',
              border: `1px solid ${MC_COLORS.cardBorder}`,
            }}
          >
            <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 2 }}>
              หลักฐานการปิดงาน
            </Typography>

            <Grid container spacing={1.75}>
              {[
                { label: 'ผู้ปิดงาน', value: closerName },
                { label: 'ช่างผู้รับผิดชอบหลัก', value: technicianDisplay },
                { label: 'ผู้ปฏิบัติงานร่วม', value: ticket.workingWith ?? 'ไม่มี' },
                { label: 'ผู้รับบริการ', value: ticket.serviceReceiver ?? '-' },
                { label: 'ผลการซ่อม', value: ticket.repairResult ?? '-' },
                {
                  label: 'ผลตรวจรับ',
                  value:
                    ticket.inspectionResult === 'accepted'
                      ? 'ตรวจรับผ่าน'
                      : ticket.inspectionResult === 'rejected'
                        ? 'ตรวจรับไม่ผ่าน'
                        : '-',
                },
              ].map((item) => (
                <Grid key={item.label} size={{ xs: 12, sm: 6 }}>
                  <Box
                    sx={{
                      height: '100%',
                      px: 2,
                      py: 2,
                      borderRadius: '12px',
                      bgcolor: '#ffffff',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                      textAlign: 'center',
                    }}
                  >
                    <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                      {item.label}
                    </Typography>
                    <Typography sx={{ fontSize: 14.5, fontWeight: 700, color: MC_COLORS.greenDark, mt: 0.5 }}>
                      {item.value}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>

            {(ticket.reporterSignatureUrl || ticket.inspectionNote) && (
              <Box
                sx={{
                  mt: 1.75,
                  p: 1.75,
                  borderRadius: '12px',
                  bgcolor: '#ffffff',
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                <Typography sx={{ fontSize: 13.5, fontWeight: 700 }}>
                  ลายเซ็นผู้แจ้งตรวจรับ
                  {ticket.reporterSignatureName ? ` · ${ticket.reporterSignatureName}` : ''}
                </Typography>
                {ticket.reporterSignedAt && (
                  <Typography sx={{ fontSize: 12, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                    ลงนามเมื่อ {ticket.reporterSignedAt}
                  </Typography>
                )}
                {ticket.inspectionNote && (
                  <Typography sx={{ fontSize: 13, color: MC_COLORS.textPrimary, mt: 0.75 }}>
                    หมายเหตุ: {ticket.inspectionNote}
                  </Typography>
                )}
                {ticket.reporterSignatureUrl && (
                  <Box
                    component="img"
                    src={ticket.reporterSignatureUrl}
                    alt="ลายเซ็นผู้แจ้งตรวจรับ"
                    sx={{
                      display: 'block',
                      mt: 1.25,
                      maxWidth: 320,
                      maxHeight: 110,
                      objectFit: 'contain',
                      border: `1px solid ${MC_COLORS.cardBorder}`,
                      borderRadius: '8px',
                      bgcolor: '#ffffff',
                    }}
                  />
                )}
              </Box>
            )}
          </Box>
          )}
        </Stack>
      </Box>
    </Drawer>
    <CameraCaptureModal
      open={closingCameraOpen}
      onClose={() => setClosingCameraOpen(false)}
      onCapture={handleClosingCameraCapture}
    />
    </>
  );
}
