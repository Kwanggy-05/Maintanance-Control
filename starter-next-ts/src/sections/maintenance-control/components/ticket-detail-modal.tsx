'use client';

import type { TicketFormOptions } from '../types';
import type { RepairTicket, MemberAccount, SparePartItem } from '../mock-data';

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
import Checkbox from '@mui/material/Checkbox';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import AlertTitle from '@mui/material/AlertTitle';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import Autocomplete from '@mui/material/Autocomplete';

import { Iconify } from 'src/components/iconify';
import { ThaiDatePicker } from 'src/components/thai-date-picker';

import { s } from '../mobile/mobile-ui';
import { StatusPill } from './status-legend';
import { TicketPhotos } from './ticket-photos';
import { SignaturePad } from './signature-pad';
import { useIsMobile } from '../mobile/use-is-mobile';
import { CameraCaptureModal } from './camera-capture-modal';
import { PhotoAttachmentGrid } from './photo-attachment-grid';
import { useMcConfirm, cancelReviewConfirm } from './mc-confirm';
import { MAX_PHOTOS, addPhotosWithinLimit } from '../photo-limit';
import { useMcCurrentUser } from '../context/current-user-context';
import { AssignedTechnicianCard } from './assigned-technician-card';
import { parseDraftPartQty, clampDraftPartQtyOnBlur } from '../draft-part-qty';
import { readDraft, applyDraft, writeDraft, unsavedValues, ticketDraftKey } from '../ticket-draft';
import { durationStepValue, DURATION_STEP_LABELS, formatDurationSeconds } from '../ticket-duration';
import {
  MC_COLORS,
  mcDarkBtnSx,
  mcPrimaryBtnSx,
  mcOutlinedBtnSx,
  type TicketStatus,
  TICKET_STATUS_META,
} from '../theme';
import {
  formatRepairDetail,
  missingRepairDetail,
  type RepairDetailFields,
  EMPTY_REPAIR_DETAIL_FIELDS,
} from '../repair-detail';
import {
  canAssignTickets,
  canHandleTickets,
  canRequestTicketCancel,
  canCancelTicketDirectly,
  canApproveCancelRequests,
} from '../permissions';
import {
  memberInitial,
  maskPersonName,
  maskEmployeeCode,
  parseWorkingWith,
  filterTeamMembers,
  serializeWorkingWith,
} from '../ticket-team-utils';
import {
  acceptTicket,
  assignTicket,
  cancelTicket,
  fetchMembers,
  saveRepairTeam,
  fetchSpareParts,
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
  directIssueMaterialRequest,
} from '../api-client';

// ----------------------------------------------------------------------

type Props = {
  ticket: RepairTicket | null;
  onClose: () => void;
  onUpdated?: (ticket: RepairTicket) => void;
};

type ActionBusy = 'accept' | 'assign' | 'cancel' | 'review' | 'status' | null;

type RepairWizardStep = 1 | 2 | 3 | 4;

type ExpenseFormState = {
  labor: string;
  external: string;
  travel: string;
  other: string;
  note: string;
};

type RepairDetailTab = 'details' | 'parts';

type DraftPartLine = { partId: string; qty: string };

const EMPTY_EXPENSE_FORM: ExpenseFormState = {
  labor: '',
  external: '',
  travel: '',
  other: '',
  note: '',
};

const EXPENSE_FIELDS: { key: Exclude<keyof ExpenseFormState, 'note'>; label: string }[] = [
  { key: 'labor', label: 'ค่าแรง' },
  { key: 'external', label: 'บริการภายนอก' },
  { key: 'travel', label: 'ค่าเดินทาง' },
  { key: 'other', label: 'ค่าใช้จ่ายอื่น' },
];

const expenseInputValue = (value: number | undefined) => (value && value > 0 ? String(value) : '');

const REPAIR_WIZARD_STEPS: { step: RepairWizardStep; label: string }[] = [
  { step: 1, label: 'ค่าใช้จ่าย' },
  { step: 2, label: 'รายละเอียดการซ่อม' },
  { step: 3, label: 'ผู้ร่วมงาน' },
  { step: 4, label: 'ส่งให้ผู้แจ้ง' },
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
  branches: [],
};

/** Everything a person can fill in on a ticket, as the ticket itself has it before they type. */
const ticketFormValues = (ticket: RepairTicket, options: TicketFormOptions) => {
  const otherCost = Math.max(
    0,
    Number(ticket.extraCost ?? 0) -
      Number(ticket.laborCost ?? 0) -
      Number(ticket.externalServiceCost ?? 0) -
      Number(ticket.travelCost ?? 0) -
      Number(ticket.vendorCost ?? 0)
  );
  return {
    repairStep: 1 as RepairWizardStep,
    repairSubTab: 'details' as RepairDetailTab,
    expenseFormOpen: false,
    expenseForm: {
      labor: expenseInputValue(ticket.laborCost),
      external: expenseInputValue(ticket.externalServiceCost),
      travel: expenseInputValue(ticket.travelCost),
      other: expenseInputValue(Math.round(otherCost * 100) / 100),
      note: '',
    } as ExpenseFormState,
    repairDetailFields: EMPTY_REPAIR_DETAIL_FIELDS,
    repairStatus: ticket.status,
    draftPartLines: [] as DraftPartLine[],
    workingWith: ticket.workingWith ?? '',
    serviceReceiver: ticket.serviceReceiver ?? '',
    technicianId: ticket.technicianId ?? '',
    assignUrgency: (ticket.urgency ?? 'ปกติ') as string,
    cancelReason: '',
    vendorName: ticket.vendorName ?? '',
    vendorPhone: ticket.vendorPhone ?? '',
    vendorAppointmentAt: '',
    vendorQuoteNo: ticket.vendorQuoteNo ?? '',
    vendorCost: ticket.vendorCost ? String(ticket.vendorCost) : '',
    vendorNote: ticket.vendorNote ?? '',
    replacementReason: ticket.replacementReason ?? '',
    replacementItems: ticket.replacementItems ?? '',
    replacementBudget: ticket.replacementBudget ? String(ticket.replacementBudget) : '',
    replacementApprover: ticket.replacementApprover ?? '',
    inspectionChoice: 'accepted' as 'accepted' | 'rejected',
    inspectionNote: '',
    signerName: ticket.reporterName,
    form: {
      categoryId:
        ticket.categoryId || options.categories.find((c) => c.name === ticket.category)?.id || '',
      deviceName: ticket.deviceName ?? '',
      location: ticket.location ?? '',
      zoneId: ticket.zoneId || options.zones.find((z) => z.name === ticket.zone)?.id || '',
      assetCode: ticket.assetCode ?? '',
      breakdownGroup: ticket.breakdownGroup ?? '',
      urgency: (ticket.urgency ?? 'ปกติ') as string,
      issue: ticket.issue,
    },
  };
};

type TicketFormValues = ReturnType<typeof ticketFormValues>;

/** Photos cannot go into the browser's storage, so they are kept only until the page is reloaded. */
const unsentClosingFiles = new Map<string, File[]>();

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

const expenseFieldLabelSx = {
  display: 'block',
  mb: { xs: 1, md: 1.25 },
  fontSize: { xs: 14.5, md: 15 },
  fontWeight: 700,
  color: MC_COLORS.textPrimary,
} as const;

const expenseInputSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#ffffff',
    borderRadius: '10px',
    fontSize: 15,
    fontWeight: 500,
    color: MC_COLORS.textPrimary,
    '& fieldset': { borderColor: MC_COLORS.inputBorder },
    '&:hover fieldset': { borderColor: MC_COLORS.inputBorderHover },
    '&.Mui-focused fieldset': { borderColor: MC_COLORS.greenPrimary },
    '& input, & textarea': { py: { xs: 1.75, md: 2.25 }, px: 1.75 },
    '&.MuiInputBase-multiline': { p: 0 },
  },
  '& .MuiInputBase-input::placeholder': {
    color: MC_COLORS.textSecondary,
    opacity: 1,
  },
} as const;

const TH_WIZARD_BORDER = MC_COLORS.inputBorder;
const TH_WIZARD_BG = MC_COLORS.surfaceTint;
const TH_SOFT_GREEN = MC_COLORS.greenSoft;
const TH_ACTIVE_GREEN = MC_COLORS.greenMid;

const repairTextAreaSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#ffffff',
    borderRadius: '10px',
    fontSize: { xs: 14.5, md: 15 },
    fontWeight: 500,
    color: MC_COLORS.textPrimary,
    '& fieldset': { borderColor: MC_COLORS.inputBorder },
    '&:hover fieldset': { borderColor: MC_COLORS.inputBorderHover },
    '&.Mui-focused fieldset': { borderColor: MC_COLORS.greenPrimary },
    '& textarea': {
      p: { xs: 1.4, md: 1.6 },
      lineHeight: 1.65,
      '&::placeholder': { color: MC_COLORS.textSecondary, opacity: 1, fontWeight: 500 },
    },
    '&.Mui-error fieldset, &.Mui-error:hover fieldset, &.Mui-error.Mui-focused fieldset': {
      borderColor: 'error.main',
    },
  },
} as const;

const repairCompactInputSx = {
  '& .MuiOutlinedInput-root': {
    bgcolor: '#ffffff',
    borderRadius: '10px',
    fontSize: 14.5,
    fontWeight: 500,
    color: MC_COLORS.textPrimary,
    '& fieldset': { borderColor: MC_COLORS.inputBorder },
    '&:hover fieldset': { borderColor: MC_COLORS.inputBorderHover },
    '&.Mui-focused fieldset': { borderColor: MC_COLORS.greenPrimary },
    '& input': { py: { xs: 1.2, md: 1.1 }, px: 1.5 },
    '& input::placeholder': { color: MC_COLORS.textSecondary, opacity: 1, fontWeight: 500 },
  },
} as const;

const repairSelectSx = {
  bgcolor: '#ffffff',
  borderRadius: '10px',
  fontSize: 14.5,
  fontWeight: 500,
  color: MC_COLORS.textPrimary,
  '& .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.inputBorder },
  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: MC_COLORS.inputBorderHover },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: MC_COLORS.greenPrimary,
    borderWidth: '1px',
  },
  '& .MuiSelect-select': { py: { xs: 1.2, md: 1.1 }, pl: 1.5, pr: 3.5 },
  '& .MuiSvgIcon-root': { color: MC_COLORS.textPrimary, right: 9 },
} as const;

const repairSkipBtnSx = {
  borderRadius: '10px',
  px: 2.25,
  py: 1,
  fontSize: { xs: 14, md: 14.5 },
  fontWeight: 700,
  bgcolor: '#ffffff',
  color: MC_COLORS.textPrimary,
  border: `1px solid ${TH_WIZARD_BORDER}`,
  boxShadow: 'none',
  '&:hover': {
    bgcolor: TH_SOFT_GREEN,
    borderColor: MC_COLORS.inputBorderHover,
    boxShadow: 'none',
  },
} as const;

const repairOrangeBtnSx = {
  ...mcPrimaryBtnSx,
  width: '100%',
  py: { xs: 1.15, md: 1.2 },
  borderRadius: '10px',
  bgcolor: MC_COLORS.yellowPrimary,
  color: MC_COLORS.textPrimary,
  fontSize: { xs: 15.5, md: 16.5 },
  fontWeight: 700,
  '&:hover': { bgcolor: MC_COLORS.yellowHover },
} as const;

export function TicketDetailModal({ ticket, onClose, onUpdated }: Props) {
  const ticketId = ticket?.id;
  const currentUser = useMcCurrentUser();
  const isMobile = useIsMobile();
  const router = useRouter();
  const canEdit = canHandleTickets(currentUser);
  const canAccept = canHandleTickets(currentUser);
  const canManageStatus = canAccept;
  const canAssign = canAssignTickets(currentUser);
  const canWorkRepair = canAccept;
  // Admin cancels at once; technicians ask an admin to approve the cancellation.
  const canCancelDirect = canCancelTicketDirectly(currentUser);
  const canRequestCancel = canRequestTicketCancel(currentUser);
  const canReviewCancel = canApproveCancelRequests(currentUser);

  const draftKey = ticketId && currentUser ? ticketDraftKey(currentUser.id, ticketId) : null;

  const prevTicketRef = useRef<RepairTicket | null>(null);
  const openedValuesRef = useRef<TicketFormValues | null>(null);
  const [loadedTicketId, setLoadedTicketId] = useState<string | null>(null);
  const closingGalleryRef = useRef<HTMLInputElement>(null);
  const [closingFiles, setClosingFiles] = useState<File[]>([]);
  const [closingCameraOpen, setClosingCameraOpen] = useState(false);
  const [submitPassword, setSubmitPassword] = useState('');
  const [closingErrorsShown, setClosingErrorsShown] = useState(false);
  const [repairStep, setRepairStep] = useState<RepairWizardStep>(1);
  const [expenseFormOpen, setExpenseFormOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState<ExpenseFormState>(EMPTY_EXPENSE_FORM);
  const [repairDetailFields, setRepairDetailFields] = useState<RepairDetailFields>(
    EMPTY_REPAIR_DETAIL_FIELDS
  );
  const [repairErrorsShown, setRepairErrorsShown] = useState(false);
  const [repairSubTab, setRepairSubTab] = useState<RepairDetailTab>('details');
  const [repairStatus, setRepairStatus] = useState<TicketStatus>(ticket?.status ?? 'accepted');
  const [partsCatalog, setPartsCatalog] = useState<SparePartItem[]>([]);
  const [partsLoading, setPartsLoading] = useState(false);
  const [partsLoadFailed, setPartsLoadFailed] = useState(false);
  const [partsLoadAttempt, setPartsLoadAttempt] = useState(0);
  const [partSearch, setPartSearch] = useState('');
  const [draftPartLines, setDraftPartLines] = useState<DraftPartLine[]>([]);
  const [partsBusy, setPartsBusy] = useState(false);
  const [partsNotice, setPartsNotice] = useState<string | null>(null);
  const [workingWith, setWorkingWith] = useState('');
  const [serviceReceiver, setServiceReceiver] = useState('');
  const [teamMembers, setTeamMembers] = useState<MemberAccount[]>([]);
  const [teamMembersLoading, setTeamMembersLoading] = useState(false);
  const [teamMembersLoaded, setTeamMembersLoaded] = useState(false);
  const [teamMembersError, setTeamMembersError] = useState<string | null>(null);
  const [teamMemberSearch, setTeamMemberSearch] = useState('');
  const [wizardBusy, setWizardBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState<ActionBusy>(null);
  const { askConfirm, confirmDialog } = useMcConfirm();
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
    const prevTicket = prevTicketRef.current;
    prevTicketRef.current = ticket;
    if (!ticket) {
      setLoadedTicketId(null);
      return;
    }
    if (prevTicket?.id === ticket.id) {
      if (prevTicket.status !== ticket.status) setRepairStatus(ticket.status);
      return;
    }

    const opened = ticketFormValues(ticket, EMPTY_OPTIONS);
    const values = draftKey
      ? applyDraft(opened, readDraft(window.localStorage, draftKey))
      : opened;
    openedValuesRef.current = opened;
    setLoadedTicketId(ticket.id);

    setStepsAnchor(null);
    setActionBusy(null);
    setSavedNotice(false);
    setError(null);
    setRepairStep(values.repairStep);
    setExpenseFormOpen(values.expenseFormOpen);
    setExpenseForm(values.expenseForm);
    setRepairDetailFields(values.repairDetailFields);
    setRepairErrorsShown(false);
    setRepairSubTab(values.repairSubTab);
    // The ticket may have moved on since the draft was written.
    setRepairStatus(
      STATUS_FLOW[ticket.status].includes(values.repairStatus) ? values.repairStatus : ticket.status
    );
    setPartsCatalog([]);
    setPartsLoading(false);
    setPartsLoadFailed(false);
    setPartSearch('');
    setDraftPartLines(values.draftPartLines);
    setPartsBusy(false);
    setPartsNotice(null);
    setClosingFiles((draftKey && unsentClosingFiles.get(draftKey)) || []);
    setClosingCameraOpen(false);
    setSubmitPassword('');
    setClosingErrorsShown(false);
    setWorkingWith(values.workingWith);
    setServiceReceiver(values.serviceReceiver);
    setTeamMembers([]);
    setTeamMembersLoading(false);
    setTeamMembersLoaded(false);
    setTeamMembersError(null);
    setTeamMemberSearch('');
    setWizardBusy(false);
    setTechnicianId(values.technicianId);
    setAssignUrgency(values.assignUrgency);
    setCancelReason(values.cancelReason);
    setVendorName(values.vendorName);
    setVendorPhone(values.vendorPhone);
    setVendorAppointmentAt(values.vendorAppointmentAt);
    setVendorQuoteNo(values.vendorQuoteNo);
    setVendorCost(values.vendorCost);
    setVendorNote(values.vendorNote);
    setVendorBusy(false);
    setReplacementReason(values.replacementReason);
    setReplacementItems(values.replacementItems);
    setReplacementBudget(values.replacementBudget);
    setReplacementApprover(values.replacementApprover);
    setReplacementBusy(false);
    setInspectionChoice(values.inspectionChoice);
    setInspectionNote(values.inspectionNote);
    setSignerName(values.signerName);
    setSignatureDataUrl(null);
    setInspectionBusy(false);
    setForm(values.form);

    setOptionsLoading(true);
    getTicketFormOptions()
      .then((res) => {
        setOptions(res);
        // Another ticket was opened while this was loading.
        if (prevTicketRef.current?.id !== ticket.id) return;
        const withOptions = ticketFormValues(ticket, res);
        openedValuesRef.current = withOptions;
        setForm((prev) => ({
          ...prev,
          categoryId: prev.categoryId || withOptions.form.categoryId,
          zoneId: prev.zoneId || withOptions.form.zoneId,
        }));
      })
      .catch(() => setOptions(EMPTY_OPTIONS))
      .finally(() => setOptionsLoading(false));
  }, [ticket, draftKey]);

  // The password and the signature are left out on purpose: they are given fresh each time.
  const currentValues: TicketFormValues = {
    repairStep,
    repairSubTab,
    expenseFormOpen,
    expenseForm,
    repairDetailFields,
    repairStatus,
    draftPartLines,
    workingWith,
    serviceReceiver,
    technicianId,
    assignUrgency,
    cancelReason,
    vendorName,
    vendorPhone,
    vendorAppointmentAt,
    vendorQuoteNo,
    vendorCost,
    vendorNote,
    replacementReason,
    replacementItems,
    replacementBudget,
    replacementApprover,
    inspectionChoice,
    inspectionNote,
    signerName,
    form,
  };
  const currentValuesJson = JSON.stringify(currentValues);

  useEffect(() => {
    const opened = openedValuesRef.current;
    // Until loadedTicketId catches up, the fields still hold the previous ticket's values.
    if (!ticket || !draftKey || !opened || loadedTicketId !== ticket.id) return;
    const finished = ticket.status === 'closed' || ticket.status === 'cancelled';
    writeDraft(
      window.localStorage,
      draftKey,
      finished
        ? {}
        : unsavedValues(JSON.parse(currentValuesJson), opened, ticketFormValues(ticket, options))
    );
    if (finished || closingFiles.length === 0) unsentClosingFiles.delete(draftKey);
    else unsentClosingFiles.set(draftKey, closingFiles);
  }, [ticket, draftKey, loadedTicketId, currentValuesJson, options, closingFiles]);

  // The message stays in view, so it must not follow the user to a step it is not about.
  useEffect(() => {
    setError(null);
  }, [repairStep, repairSubTab]);

  useEffect(() => {
    let cancelled = false;
    if (ticketId && repairSubTab === 'parts' && canWorkRepair) {
      setPartsLoading(true);
      setPartsLoadFailed(false);
      fetchSpareParts()
        .then((list) => {
          if (!cancelled) setPartsCatalog(list);
        })
        .catch((err) => {
          if (!cancelled) {
            setPartsLoadFailed(true);
            setError(err instanceof Error ? err.message : 'โหลดรายการอะไหล่ไม่สำเร็จ');
          }
        })
        .finally(() => {
          if (!cancelled) setPartsLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [ticketId, repairSubTab, canWorkRepair, partsLoadAttempt]);

  useEffect(() => {
    let cancelled = false;
    if (!ticketId || repairStep !== 3) return () => {};
    setTeamMembersLoading(true);
    setTeamMembersLoaded(false);
    setTeamMembersError(null);
    fetchMembers()
      .then((list) => {
        if (!cancelled) setTeamMembers(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setTeamMembersError(
            err instanceof Error ? err.message : 'โหลดรายชื่อพนักงานไม่สำเร็จ'
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTeamMembersLoading(false);
          setTeamMembersLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId, repairStep]);

  if (!ticket) return null;

  const isOpenTicket = ticket.status !== 'closed' && ticket.status !== 'cancelled';
  const isActiveRepair =
    ticket.status === 'accepted' ||
    ticket.status === 'repairing' ||
    ticket.status === 'waiting_parts' ||
    ticket.status === 'waiting_vendor' ||
    ticket.status === 'done' ||
    ticket.status === 'need_replace';
  const showRepairWizard = isOpenTicket && isActiveRepair && canWorkRepair;
  const repairStatusOptions = Array.from(
    new Set<TicketStatus>([ticket.status, ...STATUS_FLOW[ticket.status]])
  ).filter(
    (status) =>
      status !== 'waiting_inspect' &&
      status !== 'pending_cancel' &&
      status !== 'closed' &&
      status !== 'cancelled'
  );
  const repairDetailText = formatRepairDetail(repairDetailFields);
  const missingDetail = missingRepairDetail(repairDetailFields);
  const repairLogCount = ticket.repairLogs?.length ?? 0;
  const selectedParticipantNames = parseWorkingWith(workingWith);
  const selectedParticipants = selectedParticipantNames.map((name, index) => ({
    key: teamMembers.find((member) => member.fullName === name)?.id ?? `legacy-${index}-${name}`,
    name,
    member: teamMembers.find((member) => member.fullName === name) ?? null,
  }));
  const filteredTeamMembers = filterTeamMembers(teamMembers, teamMemberSearch);
  const mainResponsibleName =
    ticket.technicianName && ticket.technicianName !== '-'
      ? ticket.technicianName
      : (currentUser?.fullName ?? '');
  const ticketPartsCost = Number(ticket.partsCost ?? 0);
  const normalizedPartSearch = partSearch.trim().toLowerCase();
  const filteredParts = partsCatalog.filter((part) =>
    normalizedPartSearch
      ? [part.name, part.code, part.barcode, part.erpMaterialCode]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(normalizedPartSearch)
      : true
  );
  const visibleParts = filteredParts.slice(0, 8);
  const draftPartDetails = draftPartLines.flatMap((line) => {
    const part = partsCatalog.find((item) => item.id === line.partId);
    if (!part) return [];
    const qty = parseDraftPartQty(line.qty) ?? 0;
    return [{ partId: line.partId, qty, qtyText: line.qty, part }];
  });
  const draftPartsTotal = draftPartDetails.reduce(
    (sum, line) => sum + Number(line.part.costPerUnit) * line.qty,
    0
  );
  const formatBaht = (value: number) =>
    value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const existingClosingPhotoCount =
    ticket.photos?.filter((photo) => photo.type === 'closing_photo').length ?? 0;
  const hasClosingPhoto = closingFiles.length > 0 || existingClosingPhotoCount > 0;
  const isSubmittableStatus =
    ticket.status === 'accepted' ||
    ticket.status === 'repairing' ||
    ticket.status === 'done' ||
    ticket.status === 'need_replace';
  const canSubmitToReporter = isSubmittableStatus && (ticket.repairLogs?.length ?? 0) > 0;
  const isReporter = Boolean(
    currentUser && ticket.reporterId && ticket.reporterId === String(currentUser.id)
  );
  const hasTechnician = Boolean(ticket.technicianName && ticket.technicianName !== '-');
  const technicianDisplay = hasTechnician ? ticket.technicianName : 'ยังไม่มีผู้รับงาน';
  // Nobody has closed a ticket that is still open, even after a rejected inspection.
  const closerName =
    ticket.closerName || (ticket.status === 'closed' && hasTechnician && technicianDisplay) || '-';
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

  const addDraftPart = (part: SparePartItem) => {
    if (part.stockQty <= 0) {
      setError(`${part.name} หมดสต๊อก`);
      return;
    }
    const existing = draftPartLines.find((line) => line.partId === part.id);
    const existingQty = existing ? (parseDraftPartQty(existing.qty) ?? 1) : 0;
    if (existing && existingQty >= part.stockQty) {
      setError(`เบิก ${part.name} ได้ไม่เกิน ${part.stockQty} ${part.unit}`);
      return;
    }
    setError(null);
    setPartsNotice(null);
    setDraftPartLines((prev) =>
      existing
        ? prev.map((line) =>
            line.partId === part.id
              ? { ...line, qty: String(Math.min(part.stockQty, existingQty + 1)) }
              : line
          )
        : [...prev, { partId: part.id, qty: '1' }]
    );
  };

  const updateDraftPartQty = (partId: string, value: string) => {
    setDraftPartLines((prev) =>
      prev.map((line) => (line.partId === partId ? { ...line, qty: value } : line))
    );
  };

  const normalizeDraftPartQty = (partId: string) => {
    setDraftPartLines((prev) =>
      prev.map((line) => {
        if (line.partId !== partId) return line;
        const part = partsCatalog.find((item) => item.id === partId);
        return { ...line, qty: clampDraftPartQtyOnBlur(line.qty, part?.stockQty ?? 1) };
      })
    );
  };

  const removeDraftPart = (partId: string) => {
    setDraftPartLines((prev) => prev.filter((line) => line.partId !== partId));
  };

  const handleDirectIssue = () => {
    if (partsBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกงานซ่อม');
      return;
    }
    if (draftPartDetails.length === 0) {
      setError('กรุณาเลือกอะไหล่ที่ต้องการเบิก');
      return;
    }
    for (const line of draftPartDetails) {
      if (parseDraftPartQty(line.qtyText) === null) {
        setError('จำนวนต้องมากกว่า 0');
        return;
      }
      if (line.qty > line.part.stockQty) {
        setError(`สต๊อกอะไหล่ไม่เพียงพอ (คงเหลือ ${line.part.stockQty} ${line.part.name})`);
        return;
      }
    }
    setError(null);
    askConfirm({
      title: 'เบิกอะไหล่และตัดสต๊อก?',
      subject: `ใบงาน ${ticket.id}`,
      details: [
        ...draftPartDetails.map((line) => `${line.part.name} × ${line.qty} ${line.part.unit}`),
        `รวม ฿${formatBaht(draftPartsTotal)}`,
      ],
      note: 'ระบบจะตัดสต๊อกและเพิ่มค่าอะไหล่ในใบงานทันที เปลี่ยนกลับไม่ได้',
      noteIsWarning: true,
      confirmLabel: 'ยืนยันเบิกอะไหล่',
      onConfirm: submitDirectIssue,
    });
  };

  const submitDirectIssue = async () => {
    setPartsBusy(true);
    setError(null);
    setSavedNotice(false);
    setPartsNotice(null);
    try {
      const res = await directIssueMaterialRequest({
        ticketNo: ticket.id,
        items: draftPartDetails.map((line) => ({ partId: line.partId, qty: line.qty })),
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      const addedCost = Number(res.partsCostAdded ?? 0);
      const nextStatus = (res.ticketStatus ?? ticket.status) as TicketStatus;
      onUpdated?.({
        ...ticket,
        status: nextStatus,
        partsCost: Number(ticket.partsCost ?? 0) + addedCost,
      });
      setRepairStatus(nextStatus);
      setDraftPartLines([]);
      setPartSearch('');
      const issuedCount = Array.isArray(res.items) ? res.items.length : draftPartLines.length;
      setPartsNotice(
        `เบิกอะไหล่สำเร็จ ${issuedCount} รายการ · บวกค่าใช้จ่าย ฿${formatBaht(addedCost)} เข้าใบงานแล้ว`
      );
      try {
        setPartsCatalog(await fetchSpareParts());
      } catch {
        // ใบงานอัปเดตแล้ว รายการอะไหล่จะโหลดใหม่เมื่อเปิดแท็บอีกครั้ง
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'เบิกอะไหล่ไม่สำเร็จ');
    } finally {
      setPartsBusy(false);
    }
  };

  const handleSaveExpenses = async (skip = false) => {
    if (wizardBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกงานซ่อม');
      return;
    }

    const note = expenseForm.note.trim();
    const items: {
      type: Exclude<keyof ExpenseFormState, 'note'>;
      detail: string;
      amount: number;
    }[] = [];
    if (!skip) {
      for (const field of EXPENSE_FIELDS) {
        const raw = expenseForm[field.key].trim();
        if (!raw) continue;
        const amount = Number(raw);
        if (!Number.isFinite(amount) || amount <= 0) {
          setError(`กรุณาระบุ${field.label}เป็นจำนวนเงินที่มากกว่า 0`);
          return;
        }
        items.push({ type: field.key, detail: note || field.label, amount });
      }
    }

    setWizardBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await saveTicketExpenses(ticket.id, items);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (skip || items.length === 0) setExpenseForm(EMPTY_EXPENSE_FORM);
      router.refresh();
      onUpdated?.({
        ...ticket,
        extraCost: res.extraCost,
        laborCost: res.laborCost,
        externalServiceCost: res.externalServiceCost,
        travelCost: res.travelCost,
      });
      setExpenseFormOpen(false);
      setRepairSubTab('details');
      setRepairStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกค่าใช้จ่ายไม่สำเร็จ');
    } finally {
      setWizardBusy(false);
    }
  };

  /** Stops at the details tab and points at the first empty field when step 2 is not filled in. */
  const checkRepairDetail = () => {
    if (!missingDetail.message) return true;
    setRepairErrorsShown(true);
    setRepairSubTab('details');
    const fieldId = missingDetail.detail ? 'repair-inspection' : 'repair-root-cause';
    setTimeout(() => document.getElementById(fieldId)?.focus(), 0);
    return false;
  };

  const openRepairSubTab = (tab: RepairDetailTab) => {
    if (tab === 'parts' && !checkRepairDetail()) return;
    setRepairSubTab(tab);
  };

  const handleSaveRepairDetail = async () => {
    if (wizardBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์บันทึกงานซ่อม');
      return;
    }
    if (!checkRepairDetail()) return;
    setWizardBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      let nextTicket = ticket;
      if (repairStatus !== ticket.status) {
        const statusRes = await updateTicketStatus(ticket.id, repairStatus);
        if (!statusRes.ok) {
          setError(statusRes.error);
          return;
        }
        nextTicket = {
          ...ticket,
          status: repairStatus,
          repairResult:
            repairStatus === 'done'
              ? 'ซ่อมสำเร็จ'
              : repairStatus === 'need_replace'
                ? 'ต้องเปลี่ยนใหม่'
                : ticket.repairResult,
        };
      }
      const res = await addRepairDetailLog(ticket.id, repairDetailText);
      if (!res.ok) {
        if (nextTicket !== ticket) {
          router.refresh();
          onUpdated?.(nextTicket);
        }
        setError(res.error);
        return;
      }
      router.refresh();
      onUpdated?.({
        ...nextTicket,
        repairLogs: [...(nextTicket.repairLogs ?? []), res.log],
      });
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

  const toggleTeamMember = (member: MemberAccount) => {
    if (!canWorkRepair) return;
    setWorkingWith((current) => {
      const names = parseWorkingWith(current);
      const next = names.includes(member.fullName)
        ? names.filter((name) => name !== member.fullName)
        : [...names, member.fullName];
      return serializeWorkingWith(next);
    });
  };

  const removeParticipant = (name: string) => {
    if (!canWorkRepair) return;
    setWorkingWith((current) =>
      serializeWorkingWith(parseWorkingWith(current).filter((item) => item !== name))
    );
  };

  const handleSubmitToReporter = async () => {
    if (wizardBusy) return;
    if (!canWorkRepair) {
      setError('ไม่มีสิทธิ์ส่งงานให้ผู้แจ้ง');
      return;
    }
    if (!canSubmitToReporter) {
      setError(
        !isSubmittableStatus
          ? 'กรุณาบันทึกสถานะกำลังซ่อมในขั้นตอนที่ 2 ก่อนส่งตรวจรับ'
          : 'กรุณากรอกรายละเอียดและสาเหตุในขั้นตอนที่ 2 ก่อนส่งตรวจรับ'
      );
      return;
    }
    if (!hasClosingPhoto || !submitPassword) {
      setClosingErrorsShown(true);
      setError(
        [
          !hasClosingPhoto && 'กรุณาแนบรูปหลังซ่อมอย่างน้อย 1 รูปก่อนส่งตรวจรับ',
          !submitPassword && 'กรุณากรอกรหัสผ่านบัญชีของคุณ',
        ]
          .filter(Boolean)
          .join(' · ')
      );
      return;
    }
    setWizardBusy(true);
    setError(null);
    setSavedNotice(false);
    try {
      const formData = new FormData();
      formData.append('password', submitPassword);
      closingFiles.forEach((file) => formData.append('photos', file));
      const res = await submitRepairToReporter(ticket.id, formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setClosingFiles([]);
      setSubmitPassword('');
      setClosingErrorsShown(false);
      setRepairDetailFields(EMPTY_REPAIR_DETAIL_FIELDS);
      setRepairErrorsShown(false);
      setRepairSubTab('details');
      setExpenseForm((prev) => ({ ...prev, note: '' }));
      router.refresh();
      onUpdated?.({
        ...ticket,
        status: res.status,
        photos: [...(ticket.photos ?? []), ...res.photos],
        repairResult:
          ticket.repairResult ??
          (ticket.status === 'need_replace' ? 'ต้องเปลี่ยนใหม่' : 'ซ่อมสำเร็จ'),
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
    if (!isReporter) {
      setError('เฉพาะผู้แจ้งของใบงานนี้เท่านั้นที่ลงลายเซ็นตรวจรับได้');
      return;
    }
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
          res.status === 'closed' ? ticket.closerName || currentUser?.fullName : ticket.closerName,
      });
      setSignatureDataUrl(null);
      setInspectionChoice('accepted');
      setInspectionNote('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'บันทึกผลตรวจรับไม่สำเร็จ');
    } finally {
      setInspectionBusy(false);
    }
  };

  const handleAccept = () => {
    if (actionBusy) return;
    if (!canAccept) {
      setError('ไม่มีสิทธิ์รับงาน (ต้องเป็นช่างผู้ซ่อมหรือ Admin)');
      return;
    }
    setError(null);
    askConfirm({
      title: 'รับงานนี้?',
      subject: ticket.issue,
      details: [
        `ใบงาน ${ticket.id}`,
        `สถานที่ ${ticket.location || '-'}`,
        `ผู้รับงาน ${currentUser?.fullName ?? '-'}`,
      ],
      note: 'รับแล้วคุณจะเป็นช่างผู้รับผิดชอบงานนี้',
      confirmLabel: 'ยืนยันรับงาน',
      onConfirm: submitAccept,
    });
  };

  const submitAccept = async () => {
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

  const handleAssign = () => {
    if (actionBusy) return;
    if (!canAssign) {
      setError('ไม่มีสิทธิ์มอบหมายงาน (ต้องเป็น Supervisor หรือ Admin)');
      return;
    }
    if (!technicianId) {
      setError('กรุณาเลือกช่างผู้รับผิดชอบ');
      return;
    }
    setError(null);
    askConfirm({
      title: 'มอบหมายงานนี้?',
      subject: `ช่าง ${options.technicians.find((tech) => tech.id === technicianId)?.name ?? '-'}`,
      details: [`ใบงาน ${ticket.id} · ${ticket.issue}`, `ความเร่งด่วน ${assignUrgency}`],
      note: 'มอบหมายแล้วจะเปลี่ยนช่างจากหน้านี้ไม่ได้',
      confirmLabel: 'ยืนยันมอบหมาย',
      onConfirm: submitAssign,
    });
  };

  const submitAssign = async () => {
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

  const handleCancel = () => {
    if (actionBusy) return;
    if (!canCancelDirect && !canRequestCancel) {
      setError('ไม่มีสิทธิ์ยกเลิกใบงาน');
      return;
    }
    if (!cancelReason.trim()) {
      setError('กรุณาระบุเหตุผลการยกเลิก');
      return;
    }
    setError(null);
    askConfirm({
      title: canCancelDirect ? 'ยกเลิกใบงานนี้?' : 'ส่งคำขอยกเลิกใบงานนี้?',
      subject: `ใบงาน ${ticket.id}`,
      details: [ticket.issue, `เหตุผล: ${cancelReason.trim()}`],
      note: canCancelDirect
        ? 'ยกเลิกแล้วเปลี่ยนกลับไม่ได้'
        : 'ใบงานจะถูกพักไว้จนกว่า Admin จะพิจารณา',
      noteIsWarning: canCancelDirect,
      confirmLabel: canCancelDirect ? 'ยืนยันยกเลิกใบงาน' : 'ยืนยันส่งคำขอ',
      danger: true,
      onConfirm: submitCancel,
    });
  };

  const submitCancel = async () => {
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

  const handleReviewCancel = (decision: 'approve' | 'reject') => {
    if (actionBusy || !pendingCancelRequest) return;
    if (!canReviewCancel) {
      setError('เฉพาะ Admin เท่านั้นที่อนุมัติหรือไม่อนุมัติคำขอยกเลิกได้');
      return;
    }
    setError(null);
    askConfirm({
      ...cancelReviewConfirm(decision, {
        ticketNo: ticket.id,
        issue: ticket.issue,
        reason: pendingCancelRequest.reason,
        requestedByName: pendingCancelRequest.requestedByName,
      }),
      onConfirm: () => submitReviewCancel(decision, pendingCancelRequest.id),
    });
  };

  const submitReviewCancel = async (decision: 'approve' | 'reject', requestId: string) => {
    setActionBusy('review');
    setError(null);
    setSavedNotice(false);
    try {
      const res =
        decision === 'approve'
          ? await approveCancelRequest(requestId)
          : await rejectCancelRequest(requestId);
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
          r.id === requestId ? res.request : r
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
            <button type="button" className={s.btnIcon} onClick={onClose} aria-label="ย้อนกลับ">
              <Iconify icon="eva:arrow-ios-back-fill" width={20} />
            </button>
            <div className={s.tdTopTitle}>
              <small>รายละเอียดใบงาน</small>
              <b>{ticket.id}</b>
            </div>
            {(canManageStatus || canAssign) && (
              <button
                type="button"
                className={s.btnIcon}
                onClick={(e) => setStepsAnchor(e.currentTarget)}
                aria-label="เปลี่ยนสถานะงาน"
              >
                <Iconify icon="solar:restart-bold" width={19} />
              </button>
            )}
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
              {(canManageStatus || canAssign) && (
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
              )}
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
                    ? 'รอ Admin พิจารณาคำขอยกเลิก'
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

            {isOpenTicket && ticket.inspectionResult === 'rejected' && (
              <Alert severity="error" sx={{ overflowWrap: 'anywhere' }}>
                <AlertTitle sx={{ fontWeight: 700 }}>ตรวจรับไม่ผ่าน</AlertTitle>
                เหตุผล: {ticket.inspectionNote || '-'}
              </Alert>
            )}

            {/* Sign to accept job */}
            {isOpenTicket && ticket.status === 'waiting' && canAccept && (
              <Box
                sx={{
                  p: { xs: 2.25, md: 2.75 },
                  borderRadius: '16px',
                  bgcolor: MC_COLORS.surfaceTint,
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

            {/* Repair work wizard (shown after ticket is accepted) */}
            {showRepairWizard && (
              <Box
                sx={{
                  p: { xs: 1.5, md: '20px' },
                  borderRadius: '16px',
                  bgcolor: TH_WIZARD_BG,
                  border: `1px solid ${TH_WIZARD_BORDER}`,
                }}
              >
                <Typography
                  sx={{ fontSize: { xs: 18, md: 20 }, fontWeight: 700, color: MC_COLORS.greenDark }}
                >
                  บันทึกงานซ่อม
                </Typography>
                <Typography
                  sx={{ fontSize: { xs: 13, md: 13.5 }, color: MC_COLORS.textSecondary, mt: 0.5 }}
                >
                  กรอกเฉพาะข้อมูลที่เกี่ยวข้อง ขั้นที่ไม่ต้องบันทึกสามารถกดข้ามได้
                </Typography>
                {ticket.status === 'waiting_parts' && (
                  <Alert severity="info" sx={{ mt: 1.25 }}>
                    ใบงานนี้รออะไหล่อยู่ — เบิกอะไหล่ได้ทันทีในขั้นตอนที่ 2 แท็บ “อะไหล่ที่เปลี่ยน”
                    ระบบจะบวกต้นทุนอะไหล่เข้าใบงานและเปลี่ยนสถานะกลับเป็นกำลังซ่อมให้อัตโนมัติ
                  </Alert>
                )}

                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'repeat(2, minmax(0, 1fr))',
                      md: 'repeat(4, minmax(0, 1fr))',
                    },
                    gap: { xs: '8px', md: '11px' },
                    mt: { xs: 1.75, md: 2 },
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
                        onClick={() => {
                          setRepairStep(stepItem.step);
                          if (stepItem.step === 1) setExpenseFormOpen(false);
                          if (stepItem.step === 2) setRepairSubTab('details');
                        }}
                        disabled={!canGoBack}
                        aria-current={active ? 'step' : undefined}
                        sx={{
                          all: 'unset',
                          boxSizing: 'border-box',
                          cursor: canGoBack ? 'pointer' : 'default',
                          display: 'flex',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'flex-start',
                          textAlign: 'left',
                          gap: { xs: 1, md: 1.125 },
                          px: { xs: 1, md: 1.25 },
                          py: { xs: 1.1, md: 1.375 },
                          minWidth: 0,
                          borderRadius: '12px',
                          border: `${active ? '2px' : '1.5px'} solid ${active ? MC_COLORS.greenText : TH_WIZARD_BORDER}`,
                          bgcolor: active ? MC_COLORS.greenSoft : '#ffffff',
                          transition: 'all 0.15s',
                          ...(canGoBack && { '&:hover': { borderColor: MC_COLORS.inputBorderHover } }),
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
                            fontWeight: 700,
                            bgcolor: active ? MC_COLORS.greenMid : MC_COLORS.greenSoft,
                            color: active ? '#ffffff' : MC_COLORS.greenMid,
                          }}
                        >
                          {stepItem.step}
                        </Box>
                        <Typography
                          component="span"
                          sx={{
                            maxWidth: '100%',
                            fontSize: { xs: 12.5, md: 15 },
                            fontWeight: active ? 700 : 600,
                            color: active ? MC_COLORS.textPrimary : MC_COLORS.textSecondary,
                            lineHeight: 1.25,
                            textAlign: 'left',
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
                    mt: { xs: 1.5, md: '28px' },
                    p: repairStep === 2 ? 0 : { xs: 1.5, md: '16px 22px' },
                    borderRadius: '14px',
                    bgcolor: repairStep === 2 ? '#ffffff' : TH_WIZARD_BG,
                    border: `1px solid ${TH_WIZARD_BORDER}`,
                    overflow: 'hidden',
                  }}
                >
                  {repairStep === 1 && (
                    <>
                      <Stack
                        direction="row"
                        spacing={{ xs: 1, md: 1.25 }}
                        alignItems="flex-start"
                        sx={{ mb: 1.5 }}
                      >
                        <Box
                          sx={{
                            px: { xs: 1.25, md: 1.5 },
                            py: 0.4,
                            borderRadius: 99,
                            bgcolor: MC_COLORS.greenMid,
                            color: '#ffffff',
                            fontSize: { xs: 11.5, md: 12.5 },
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          ขั้นตอนที่ 1
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            sx={{
                              fontSize: { xs: 17, md: 19 },
                              fontWeight: 700,
                              color: MC_COLORS.textPrimary,
                              lineHeight: 1.35,
                            }}
                          >
                            ค่าใช้จ่ายเพิ่มเติมที่ไม่ใช่สินค้า
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: { xs: 13, md: 14 },
                              color: MC_COLORS.textSecondary,
                              mt: 0.5,
                            }}
                          >
                            ค่าแรง ค่าบริการภายนอก ค่าเดินทาง หรือค่าใช้จ่ายอื่น
                          </Typography>
                        </Box>
                      </Stack>

                      {expenseFormOpen ? (
                        <>
                          <Box
                            sx={{
                              display: 'flex',
                              flexDirection: { xs: 'column-reverse', sm: 'row' },
                              alignItems: 'stretch',
                              gap: { xs: 1, sm: '9px' },
                              p: { xs: 0.75, sm: 1 },
                              mb: 1.5,
                              bgcolor: '#ffffff',
                              borderRadius: '10px',
                              boxShadow: `0 1px 0 ${TH_WIZARD_BORDER}`,
                            }}
                          >
                            <Button
                              onClick={() => setExpenseFormOpen(false)}
                              disabled={wizardBusy}
                              sx={{
                                flexShrink: 0,
                                width: { xs: '100%', sm: 'auto' },
                                minWidth: { xs: 0, sm: 108 },
                                height: { xs: 48, md: 56 },
                                px: 2,
                                borderRadius: '12px',
                                bgcolor: '#ffffff',
                                color: MC_COLORS.textPrimary,
                                border: `1px solid ${TH_WIZARD_BORDER}`,
                                fontSize: 15,
                                fontWeight: 700,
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
                              onClick={() => handleSaveExpenses()}
                              disabled={wizardBusy || !canWorkRepair}
                              sx={{
                                ...mcPrimaryBtnSx,
                                flex: { xs: 'none', sm: 1 },
                                width: { xs: '100%', sm: 'auto' },
                                height: { xs: 48, md: 56 },
                                px: 2,
                                borderRadius: '12px',
                                bgcolor: MC_COLORS.yellowPrimary,
                                color: MC_COLORS.textPrimary,
                                fontSize: { xs: 15.5, md: 16.5 },
                                fontWeight: 700,
                                '&:hover': { bgcolor: MC_COLORS.yellowHover },
                              }}
                            >
                              {wizardBusy ? 'กำลังบันทึก...' : 'บันทึกรายการใหม่'}
                            </Button>
                          </Box>

                          <Box
                            sx={{
                              display: 'grid',
                              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                              columnGap: 1.75,
                              rowGap: { xs: 1.75, md: 2 },
                            }}
                          >
                            {EXPENSE_FIELDS.map((field) => (
                              <Box key={field.key}>
                                <Typography
                                  component="label"
                                  htmlFor={`expense-${field.key}`}
                                  sx={expenseFieldLabelSx}
                                >
                                  {field.label}
                                </Typography>
                                <TextField
                                  id={`expense-${field.key}`}
                                  fullWidth
                                  type="number"
                                  value={expenseForm[field.key]}
                                  disabled={!canWorkRepair}
                                  onChange={(e) =>
                                    setExpenseForm((prev) => ({
                                      ...prev,
                                      [field.key]: e.target.value,
                                    }))
                                  }
                                  slotProps={{
                                    htmlInput: { min: 0, step: '0.01', inputMode: 'decimal' },
                                  }}
                                  sx={expenseInputSx}
                                />
                              </Box>
                            ))}
                          </Box>

                          <Box sx={{ mt: { xs: 1.75, md: 2 } }}>
                            <Typography
                              component="label"
                              htmlFor="expense-note"
                              sx={expenseFieldLabelSx}
                            >
                              หมายเหตุ
                            </Typography>
                            <TextField
                              id="expense-note"
                              fullWidth
                              multiline
                              minRows={1}
                              placeholder="เอกสารอ้างอิงหรือรายละเอียด"
                              value={expenseForm.note}
                              disabled={!canWorkRepair}
                              onChange={(e) =>
                                setExpenseForm((prev) => ({ ...prev, note: e.target.value }))
                              }
                              sx={expenseInputSx}
                            />
                          </Box>
                        </>
                      ) : (
                        <Stack
                          direction={{ xs: 'column', sm: 'row' }}
                          spacing={1.25}
                          justifyContent="flex-end"
                          flexWrap="wrap"
                          useFlexGap
                          sx={{ '& > button': { width: { xs: '100%', sm: 'auto' } } }}
                        >
                          <Button
                            onClick={() => setExpenseFormOpen(true)}
                            disabled={wizardBusy || !canWorkRepair}
                            startIcon={<Iconify icon="mingcute:add-line" width={18} />}
                            sx={{
                              ...mcPrimaryBtnSx,
                              px: 2.5,
                              py: { xs: 1.15, md: 1.25 },
                              borderRadius: '12px',
                              bgcolor: MC_COLORS.yellowPrimary,
                              color: MC_COLORS.textPrimary,
                              fontSize: { xs: 15, md: 15.5 },
                              fontWeight: 700,
                              '&:hover': { bgcolor: MC_COLORS.yellowHover },
                            }}
                          >
                            เพิ่มค่าใช้จ่ายรายการใหม่
                          </Button>
                          <Button
                            onClick={() => handleSaveExpenses(true)}
                            disabled={wizardBusy || !canWorkRepair}
                            sx={{
                              ...mcOutlinedBtnSx,
                              px: 2.5,
                              py: { xs: 1.15, md: 1.25 },
                              borderRadius: '12px',
                              fontSize: { xs: 15, md: 15.5 },
                              fontWeight: 700,
                            }}
                          >
                            ไม่มีค่าใช้จ่าย — ข้าม
                          </Button>
                        </Stack>
                      )}
                    </>
                  )}

                  {repairStep === 2 && (
                    <>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="flex-start"
                        spacing={2}
                        sx={{
                          px: { xs: 1.75, md: 2.5 },
                          py: { xs: 1.5, md: 1.75 },
                          bgcolor: TH_SOFT_GREEN,
                          borderBottom: `1px solid ${TH_WIZARD_BORDER}`,
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            sx={{
                              fontSize: { xs: 17, md: 19 },
                              fontWeight: 700,
                              color: MC_COLORS.textPrimary,
                              lineHeight: 1.35,
                            }}
                          >
                            บันทึกการซ่อมโดยช่าง
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: { xs: 12.5, md: 13 },
                              color: MC_COLORS.textSecondary,
                              mt: 0.35,
                            }}
                          >
                            การตรวจสอบ · การแก้ไข · อะไหล่ที่เปลี่ยน
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            px: 1.5,
                            py: 0.5,
                            borderRadius: 99,
                            bgcolor: '#ffffff',
                            border: `1px solid ${TH_WIZARD_BORDER}`,
                            fontSize: 12,
                            fontWeight: 700,
                            color: MC_COLORS.textPrimary,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {repairLogCount} บันทึก
                        </Box>
                      </Stack>

                      <Box sx={{ p: { xs: 1.5, md: '18px 24px 22px' }, bgcolor: '#ffffff' }}>
                        <Stack direction="row" spacing={{ xs: 1, md: 1.25 }} alignItems="stretch">
                          <Button
                            onClick={() => {
                              if (repairSubTab === 'parts') {
                                setRepairSubTab('details');
                              } else {
                                setRepairStep(1);
                              }
                            }}
                            disabled={wizardBusy}
                            sx={{
                              ...repairSkipBtnSx,
                              flexShrink: 0,
                              px: { xs: 1.75, md: 2.25 },
                              py: { xs: 1.1, md: 1.2 },
                              fontSize: { xs: 14.5, md: 15.5 },
                            }}
                          >
                            ย้อนกลับ
                          </Button>
                          <Button
                            onClick={() => {
                              if (repairSubTab === 'details') {
                                openRepairSubTab('parts');
                              } else {
                                void handleSaveRepairDetail();
                              }
                            }}
                            disabled={wizardBusy || !canWorkRepair}
                            sx={{
                              ...repairOrangeBtnSx,
                              flex: 1,
                              width: 'auto',
                              minWidth: 0,
                              py: { xs: 1.1, md: 1.2 },
                              px: { xs: 1, md: 2 },
                              lineHeight: 1.35,
                              fontSize: { xs: 13.5, md: 16 },
                            }}
                          >
                            {wizardBusy
                              ? 'กำลังบันทึก...'
                              : repairSubTab === 'details'
                                ? 'ถัดไป — รายการอะไหล่'
                                : 'บันทึกและไปขั้นตอนที่ 3 — ผู้ร่วมงาน'}
                          </Button>
                        </Stack>

                        {repairSubTab === 'details' && missingDetail.message && (
                          <Alert
                            severity={repairErrorsShown ? 'error' : 'warning'}
                            sx={{ mt: 1.5, fontSize: { xs: 13, md: 13.5 } }}
                          >
                            {missingDetail.message}
                          </Alert>
                        )}

                        <Divider sx={{ my: { xs: 1.5, md: 1.75 }, borderColor: '#dfe8e2' }} />

                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1,
                            px: { xs: 1.25, md: 1.5 },
                            py: { xs: 1.1, md: 1.25 },
                            borderRadius: '10px',
                            bgcolor: TH_SOFT_GREEN,
                          }}
                        >
                          <Iconify
                            icon="eva:checkmark-fill"
                            width={16}
                            sx={{ color: TH_ACTIVE_GREEN, flexShrink: 0 }}
                          />
                          <Box sx={{ minWidth: 0 }}>
                            <Typography sx={{ fontSize: { xs: 12.5, md: 13.5 }, color: MC_COLORS.textPrimary }}>
                              ผู้รับผิดชอบหลัก{' '}
                              <Box component="span" sx={{ fontWeight: 700 }}>
                                {technicianDisplay}
                              </Box>
                            </Typography>
                            <Typography
                              sx={{
                                fontSize: { xs: 11.5, md: 12 },
                                color: MC_COLORS.textSecondary,
                                mt: 0.35,
                              }}
                            >
                              ผู้รับผิดชอบหลักของงานนี้ · ผู้ปฏิบัติงานร่วมระบุได้ในขั้นตอนที่ 3
                            </Typography>
                          </Box>
                        </Box>

                        <Box
                          role="tablist"
                          aria-label="หัวข้อในขั้นตอนที่ 2"
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                            gap: { xs: 1, md: '10px' },
                            mt: { xs: 1.5, md: 1.75 },
                          }}
                        >
                          {(
                            [
                              { id: 'details', label: '2 รายละเอียดและสาเหตุ' },
                              { id: 'parts', label: '3 อะไหล่ที่เปลี่ยน' },
                            ] as { id: RepairDetailTab; label: string }[]
                          ).map((tab) => {
                            const active = repairSubTab === tab.id;
                            return (
                              <Box
                                key={tab.id}
                                component="button"
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => openRepairSubTab(tab.id)}
                                sx={{
                                  all: 'unset',
                                  boxSizing: 'border-box',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  minHeight: { xs: 40, md: 38 },
                                  px: 1,
                                  py: 0.75,
                                  borderRadius: '10px',
                                  bgcolor: active ? TH_ACTIVE_GREEN : TH_SOFT_GREEN,
                                  color: active ? '#ffffff' : MC_COLORS.textPrimary,
                                  fontSize: { xs: 12.5, md: 14 },
                                  fontWeight: 700,
                                  lineHeight: 1.3,
                                  textAlign: 'center',
                                  transition: 'background-color 0.15s, color 0.15s',
                                  '&:hover': {
                                    bgcolor: active ? TH_ACTIVE_GREEN : '#d9e9de',
                                  },
                                  '&:focus-visible': {
                                    outline: `2px solid ${MC_COLORS.greenPrimary}`,
                                    outlineOffset: 2,
                                  },
                                }}
                              >
                                {tab.label}
                              </Box>
                            );
                          })}
                        </Box>

                        <Box
                          sx={{
                            mt: 1.5,
                            px: { xs: 1.25, md: 1.5 },
                            py: { xs: 1.1, md: 1.25 },
                            borderRadius: '10px',
                            bgcolor: TH_WIZARD_BG,
                            border: `1px solid ${TH_WIZARD_BORDER}`,
                          }}
                        >
                          <Typography sx={{ fontSize: { xs: 13, md: 13.5 }, color: MC_COLORS.textSecondary }}>
                            {ticketPartsCost > 0
                              ? `ค่าอะไหล่ที่บันทึกในใบงานนี้ ${ticketPartsCost.toLocaleString(
                                  'th-TH',
                                  {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  }
                                )} บาท`
                              : 'ยังไม่มีอะไหล่ที่บันทึกในใบงานนี้'}
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: { xs: 12.5, md: 13 },
                              color: MC_COLORS.textSecondary,
                              mt: 0.6,
                            }}
                          >
                            คลังอะไหล่ · เบิกอะไหล่ได้ทันทีจากรายการด้านล่าง
                          </Typography>
                        </Box>

                        {repairSubTab === 'details' ? (
                          <>
                            <Box
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                  xs: '1fr',
                                  md: 'repeat(2, minmax(0, 1fr))',
                                },
                                columnGap: 2,
                                rowGap: { xs: 1.5, md: 1.75 },
                                mt: { xs: 1.5, md: 1.75 },
                              }}
                            >
                              <Box>
                                <Typography
                                  component="label"
                                  htmlFor="repair-inspection"
                                  sx={expenseFieldLabelSx}
                                >
                                  การตรวจสอบ
                                </Typography>
                                <TextField
                                  id="repair-inspection"
                                  error={repairErrorsShown && missingDetail.detail}
                                  helperText={
                                    repairErrorsShown && missingDetail.detail
                                      ? 'กรอกการตรวจสอบหรือการแก้ไขอย่างน้อย 1 ช่อง'
                                      : undefined
                                  }
                                  fullWidth
                                  multiline
                                  minRows={3}
                                  placeholder="ระบุสิ่งที่ตรวจพบ ผลการวัด หรือสาเหตุเบื้องต้น"
                                  value={repairDetailFields.inspection}
                                  disabled={!canWorkRepair}
                                  onChange={(e) =>
                                    setRepairDetailFields((prev) => ({
                                      ...prev,
                                      inspection: e.target.value,
                                    }))
                                  }
                                  sx={repairTextAreaSx}
                                />
                              </Box>
                              <Box>
                                <Typography
                                  component="label"
                                  htmlFor="repair-action"
                                  sx={expenseFieldLabelSx}
                                >
                                  การแก้ไข
                                </Typography>
                                <TextField
                                  id="repair-action"
                                  error={repairErrorsShown && missingDetail.detail}
                                  fullWidth
                                  multiline
                                  minRows={3}
                                  placeholder="ระบุวิธีแก้ไข ปรับตั้ง หรือดำเนินการที่ทำแล้ว"
                                  value={repairDetailFields.action}
                                  disabled={!canWorkRepair}
                                  onChange={(e) =>
                                    setRepairDetailFields((prev) => ({
                                      ...prev,
                                      action: e.target.value,
                                    }))
                                  }
                                  sx={repairTextAreaSx}
                                />
                              </Box>
                              <Box sx={{ gridColumn: { md: '1 / -1' } }}>
                                <Typography
                                  component="label"
                                  htmlFor="repair-root-cause"
                                  sx={expenseFieldLabelSx}
                                >
                                  Root Cause / สาเหตุที่ยืนยันแล้ว
                                </Typography>
                                <TextField
                                  id="repair-root-cause"
                                  error={repairErrorsShown && missingDetail.rootCause}
                                  helperText={
                                    repairErrorsShown && missingDetail.rootCause
                                      ? 'กรุณาระบุสาเหตุที่ยืนยันแล้ว'
                                      : undefined
                                  }
                                  fullWidth
                                  multiline
                                  minRows={3}
                                  placeholder="ระบุสาเหตุหลัก อุปกรณ์ที่เสีย หรือสาเหตุที่ยืนยันแล้ว"
                                  value={repairDetailFields.rootCause}
                                  disabled={!canWorkRepair}
                                  onChange={(e) =>
                                    setRepairDetailFields((prev) => ({
                                      ...prev,
                                      rootCause: e.target.value,
                                    }))
                                  }
                                  sx={repairTextAreaSx}
                                />
                              </Box>
                            </Box>

                            <Box
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                  xs: '1fr',
                                  sm: 'minmax(0, 0.9fr) minmax(0, 1.1fr)',
                                },
                                gap: { xs: 1.5, md: 2 },
                                mt: { xs: 1.5, md: 1.75 },
                              }}
                            >
                              <Box>
                                <Typography
                                  component="label"
                                  htmlFor="repair-status"
                                  sx={expenseFieldLabelSx}
                                >
                                  สถานะงาน
                                </Typography>
                                <Select
                                  id="repair-status"
                                  fullWidth
                                  value={repairStatus}
                                  disabled={!canWorkRepair}
                                  onChange={(e) => setRepairStatus(e.target.value as TicketStatus)}
                                  sx={repairSelectSx}
                                >
                                  {repairStatusOptions.map((status) => (
                                    <MenuItem key={status} value={status}>
                                      {TICKET_STATUS_META[status].label}
                                    </MenuItem>
                                  ))}
                                </Select>
                              </Box>
                              <Box>
                                <Typography
                                  component="label"
                                  htmlFor="repair-note"
                                  sx={expenseFieldLabelSx}
                                >
                                  หมายเหตุสาเหตุ
                                </Typography>
                                <TextField
                                  id="repair-note"
                                  fullWidth
                                  placeholder="หมายเหตุที่ผู้แจ้งจะเห็น"
                                  value={repairDetailFields.note}
                                  disabled={!canWorkRepair}
                                  onChange={(e) =>
                                    setRepairDetailFields((prev) => ({
                                      ...prev,
                                      note: e.target.value,
                                    }))
                                  }
                                  sx={repairCompactInputSx}
                                />
                              </Box>
                            </Box>
                          </>
                        ) : (
                          <>
                            <Box
                              sx={{
                                mt: { xs: 1.5, md: 1.75 },
                                p: { xs: 1.5, md: 1.75 },
                                borderRadius: '10px',
                                bgcolor: '#ffffff',
                                border: `1px solid ${TH_WIZARD_BORDER}`,
                              }}
                            >
                              <Typography
                                sx={{
                                  fontSize: { xs: 13.5, md: 14 },
                                  fontWeight: 700,
                                  color: MC_COLORS.textPrimary,
                                }}
                              >
                                เบิกอะไหล่จากคลัง
                              </Typography>
                              <Typography
                                sx={{
                                  fontSize: { xs: 12.5, md: 13 },
                                  color: MC_COLORS.textSecondary,
                                  mt: 0.6,
                                  lineHeight: 1.65,
                                }}
                              >
                                เลือกอะไหล่ที่เปลี่ยน
                                ระบบจะตัดสต๊อกและบันทึกค่าใช้จ่ายเข้าใบงานทันที โดยไม่ต้องขออนุมัติ
                              </Typography>

                              {partsNotice && (
                                <Alert severity="success" sx={{ mt: 1.25, fontSize: 12.5 }}>
                                  {partsNotice}
                                </Alert>
                              )}

                              <TextField
                                fullWidth
                                size="small"
                                type="search"
                                placeholder="ค้นหาชื่อ รหัสอะไหล่ รหัส ERP หรือบาร์โค้ด"
                                value={partSearch}
                                disabled={!canWorkRepair || partsBusy}
                                onChange={(e) => setPartSearch(e.target.value)}
                                sx={{ ...repairCompactInputSx, mt: 1.25 }}
                              />

                              <Typography
                                sx={{ fontSize: 12, color: MC_COLORS.textSecondary, mt: 1 }}
                              >
                                {partsLoading
                                  ? 'กำลังโหลดรายการอะไหล่...'
                                  : partsLoadFailed
                                    ? 'โหลดรายการอะไหล่ไม่สำเร็จ'
                                    : `แสดง ${visibleParts.length} จาก ${filteredParts.length} รายการ`}
                              </Typography>

                              {partsLoadFailed && (
                                <Button
                                  size="small"
                                  onClick={() => {
                                    setError(null);
                                    setPartsLoadAttempt((n) => n + 1);
                                  }}
                                  sx={{ ...mcOutlinedBtnSx, mt: 1 }}
                                >
                                  โหลดอีกครั้ง
                                </Button>
                              )}

                              {!partsLoading && !partsLoadFailed && filteredParts.length === 0 && (
                                <Typography
                                  sx={{
                                    mt: 1,
                                    px: 1.25,
                                    py: 1.5,
                                    borderRadius: '9px',
                                    bgcolor: TH_WIZARD_BG,
                                    fontSize: 12.5,
                                    color: MC_COLORS.textSecondary,
                                    textAlign: 'center',
                                  }}
                                >
                                  ไม่พบอะไหล่ที่ค้นหา
                                </Typography>
                              )}

                              <Stack
                                spacing={1}
                                sx={{ mt: 1, maxHeight: 312, overflowY: 'auto', pr: 0.5 }}
                              >
                                {visibleParts.map((part) => {
                                  const selectedLine = draftPartLines.find(
                                    (line) => line.partId === part.id
                                  );
                                  const soldOut = part.stockQty <= 0;
                                  return (
                                    <Box
                                      key={part.id}
                                      sx={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 1.25,
                                        p: 1.25,
                                        borderRadius: '10px',
                                        border: `1px solid ${selectedLine ? MC_COLORS.greenBorder : TH_WIZARD_BORDER}`,
                                        bgcolor: selectedLine ? MC_COLORS.surfaceTint : '#ffffff',
                                      }}
                                    >
                                      {part.imageUrl ? (
                                        <Box
                                          component="img"
                                          src={part.imageUrl}
                                          alt={part.name}
                                          sx={{
                                            width: 40,
                                            height: 40,
                                            flexShrink: 0,
                                            borderRadius: '8px',
                                            objectFit: 'cover',
                                          }}
                                        />
                                      ) : (
                                        <Box
                                          sx={{
                                            width: 40,
                                            height: 40,
                                            flexShrink: 0,
                                            display: 'grid',
                                            placeItems: 'center',
                                            borderRadius: '8px',
                                            bgcolor: TH_WIZARD_BG,
                                            color: MC_COLORS.greenText,
                                          }}
                                        >
                                          <Iconify icon="mc:box" width={20} />
                                        </Box>
                                      )}
                                      <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography
                                          sx={{ fontSize: 13.5, fontWeight: 700, color: MC_COLORS.textPrimary }}
                                        >
                                          {part.name}
                                        </Typography>
                                        <Typography
                                          sx={{ fontSize: 12, color: MC_COLORS.textSecondary }}
                                        >
                                          {part.code}
                                          {part.barcode ? ` · บาร์โค้ด ${part.barcode}` : ''}
                                          {part.erpMaterialCode
                                            ? ` · ERP ${part.erpMaterialCode}`
                                            : ''}
                                        </Typography>
                                        <Typography
                                          sx={{
                                            fontSize: 12,
                                            color: soldOut ? MC_COLORS.danger : MC_COLORS.textSecondary,
                                            mt: 0.25,
                                          }}
                                        >
                                          คงเหลือ {part.stockQty} {part.unit} · ฿
                                          {formatBaht(Number(part.costPerUnit))}/{part.unit}
                                        </Typography>
                                      </Box>
                                      <Button
                                        size="small"
                                        onClick={() => addDraftPart(part)}
                                        disabled={!canWorkRepair || partsBusy || soldOut}
                                        sx={{
                                          minWidth: 64,
                                          px: 1.25,
                                          py: 0.75,
                                          borderRadius: '8px',
                                          fontSize: 12.5,
                                          fontWeight: 700,
                                          bgcolor: selectedLine ? MC_COLORS.greenSoft : '#ffffff',
                                          color: selectedLine ? MC_COLORS.greenText : MC_COLORS.textPrimary,
                                          border: `1px solid ${selectedLine ? MC_COLORS.greenBorder : TH_WIZARD_BORDER}`,
                                          boxShadow: 'none',
                                          '&:hover': { bgcolor: MC_COLORS.greenSoft, boxShadow: 'none' },
                                        }}
                                      >
                                        {soldOut ? 'หมด' : selectedLine ? 'เพิ่มอีก' : 'เลือก'}
                                      </Button>
                                    </Box>
                                  );
                                })}
                              </Stack>
                            </Box>

                            <Box
                              sx={{
                                mt: { xs: 1.5, md: 1.75 },
                                p: { xs: 1.5, md: 1.75 },
                                borderRadius: '10px',
                                bgcolor: '#ffffff',
                                border: `1px solid ${TH_WIZARD_BORDER}`,
                              }}
                            >
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                                spacing={1}
                              >
                                <Typography
                                  sx={{
                                    fontSize: { xs: 13.5, md: 14 },
                                    fontWeight: 700,
                                    color: MC_COLORS.textPrimary,
                                  }}
                                >
                                  รายการที่จะเบิก
                                </Typography>
                                <Box
                                  sx={{
                                    px: 1.1,
                                    py: 0.35,
                                    borderRadius: 99,
                                    bgcolor: TH_SOFT_GREEN,
                                    fontSize: 11.5,
                                    fontWeight: 700,
                                    color: MC_COLORS.greenText,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {draftPartDetails.length} รายการ
                                </Box>
                              </Stack>

                              {draftPartDetails.length === 0 ? (
                                <Typography
                                  sx={{
                                    mt: 1.25,
                                    px: 1.25,
                                    py: 1.75,
                                    borderRadius: '9px',
                                    bgcolor: TH_WIZARD_BG,
                                    fontSize: 12.5,
                                    color: MC_COLORS.textSecondary,
                                    textAlign: 'center',
                                  }}
                                >
                                  ยังไม่มีรายการอะไหล่ที่เลือก
                                </Typography>
                              ) : (
                                <Stack spacing={1} sx={{ mt: 1.25 }}>
                                  {draftPartDetails.map(({ part, qty, qtyText }) => (
                                    <Box
                                      key={part.id}
                                      sx={{
                                        display: 'flex',
                                        flexWrap: { xs: 'wrap', sm: 'nowrap' },
                                        alignItems: 'center',
                                        gap: 1,
                                        p: 1.1,
                                        borderRadius: '9px',
                                        bgcolor: TH_WIZARD_BG,
                                        border: `1px solid ${TH_WIZARD_BORDER}`,
                                      }}
                                    >
                                      <Box sx={{ minWidth: 0, flex: 1 }}>
                                        <Typography sx={{ fontSize: 13, fontWeight: 700 }}>
                                          {part.name}
                                        </Typography>
                                        <Typography
                                          sx={{ fontSize: 11.5, color: MC_COLORS.textSecondary }}
                                        >
                                          {part.code} · คงเหลือ {part.stockQty} {part.unit}
                                        </Typography>
                                      </Box>
                                      <TextField
                                        type="number"
                                        size="small"
                                        value={qtyText}
                                        disabled={!canWorkRepair || partsBusy}
                                        onChange={(e) =>
                                          updateDraftPartQty(part.id, e.target.value)
                                        }
                                        onBlur={() => normalizeDraftPartQty(part.id)}
                                        inputProps={{
                                          min: 1,
                                          max: part.stockQty,
                                          'aria-label': `จำนวน ${part.name}`,
                                        }}
                                        sx={{
                                          width: 78,
                                          '& .MuiOutlinedInput-root': {
                                            borderRadius: '8px',
                                            fontSize: 13,
                                            bgcolor: '#ffffff',
                                          },
                                          '& input': {
                                            py: 0.75,
                                            px: 1,
                                            textAlign: 'center',
                                          },
                                        }}
                                      />
                                      <Typography
                                        sx={{
                                          width: 88,
                                          textAlign: 'right',
                                          fontSize: 12.5,
                                          fontWeight: 700,
                                          color: MC_COLORS.textPrimary,
                                        }}
                                      >
                                        ฿{formatBaht(Number(part.costPerUnit) * qty)}
                                      </Typography>
                                      <IconButton
                                        size="small"
                                        aria-label={`ลบ ${part.name}`}
                                        disabled={!canWorkRepair || partsBusy}
                                        onClick={() => removeDraftPart(part.id)}
                                        sx={{ color: MC_COLORS.danger }}
                                      >
                                        <Iconify icon="mc:trash" width={18} />
                                      </IconButton>
                                    </Box>
                                  ))}
                                </Stack>
                              )}

                              <Divider sx={{ my: 1.5, borderColor: '#dfe8e2' }} />
                              <Stack
                                direction="row"
                                justifyContent="space-between"
                                alignItems="center"
                              >
                                <Typography
                                  sx={{ fontSize: 13, fontWeight: 700, color: MC_COLORS.textPrimary }}
                                >
                                  ยอดอะไหล่ที่เบิกครั้งนี้
                                </Typography>
                                <Typography
                                  sx={{ fontSize: 16, fontWeight: 800, color: MC_COLORS.greenDark }}
                                >
                                  ฿{formatBaht(draftPartsTotal)}
                                </Typography>
                              </Stack>
                              <Typography
                                sx={{ fontSize: 12, color: MC_COLORS.textSecondary, mt: 0.5 }}
                              >
                                ค่าอะไหล่ใน Job ปัจจุบัน ฿{formatBaht(ticketPartsCost)} · หลังเบิก ฿
                                {formatBaht(ticketPartsCost + draftPartsTotal)}
                              </Typography>

                              <Button
                                fullWidth
                                onClick={handleDirectIssue}
                                disabled={
                                  !canWorkRepair || partsBusy || draftPartDetails.length === 0
                                }
                                sx={{
                                  ...mcPrimaryBtnSx,
                                  mt: 1.5,
                                  py: { xs: 1.15, md: 1.2 },
                                  borderRadius: '10px',
                                  fontSize: { xs: 14.5, md: 15.5 },
                                }}
                              >
                                {partsBusy ? 'กำลังเบิกอะไหล่...' : 'เบิกอะไหล่ทันที'}
                              </Button>
                            </Box>
                          </>
                        )}
                      </Box>
                    </>
                  )}

                  {repairStep === 3 && (
                    <>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="flex-start"
                        spacing={1.5}
                        sx={{ mb: 1.25 }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            sx={{
                              fontSize: 12.5,
                              fontWeight: 800,
                              color: MC_COLORS.greenText,
                              letterSpacing: 0.1,
                            }}
                          >
                            ทีมปฏิบัติงานในรอบ
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: { xs: 20, md: 22 },
                              fontWeight: 700,
                              color: MC_COLORS.textPrimary,
                              mt: 0.25,
                              lineHeight: 1.3,
                            }}
                          >
                            ผู้ปฏิบัติงานร่วม
                          </Typography>
                          <Typography
                            sx={{
                              fontSize: { xs: 12, md: 12.5 },
                              color: MC_COLORS.textSecondary,
                              mt: 0.5,
                            }}
                          >
                            ผู้รับผิดชอบหลัก:{' '}
                            <Box
                              component="span"
                              sx={{ fontWeight: 700, color: MC_COLORS.textPrimary }}
                            >
                              {mainResponsibleName ? maskPersonName(mainResponsibleName) : '-'}
                            </Box>
                          </Typography>
                        </Box>
                        <Box
                          sx={{
                            px: 1.5,
                            py: 0.55,
                            borderRadius: '999px',
                            bgcolor: '#ffffff',
                            border: `1px solid ${TH_WIZARD_BORDER}`,
                            fontSize: 12.5,
                            fontWeight: 700,
                            color: MC_COLORS.textPrimary,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {selectedParticipants.length} คน
                        </Box>
                      </Stack>

                      <Stack
                        direction={{ xs: 'column-reverse', sm: 'row' }}
                        spacing={1.25}
                        sx={{ mb: 1.5 }}
                      >
                        <Button
                          onClick={() => setRepairStep(4)}
                          disabled={wizardBusy}
                          sx={{
                            minWidth: { sm: 148 },
                            px: 2.25,
                            py: 1.25,
                            borderRadius: '10px',
                            fontSize: 15,
                            fontWeight: 700,
                            bgcolor: '#ffffff',
                            color: MC_COLORS.textPrimary,
                            border: `1px solid ${TH_WIZARD_BORDER}`,
                            boxShadow: 'none',
                            '&:hover': {
                              bgcolor: TH_SOFT_GREEN,
                              borderColor: MC_COLORS.inputBorderHover,
                              boxShadow: 'none',
                            },
                          }}
                        >
                          ข้ามขั้นตอนนี้
                        </Button>
                        <Button
                          onClick={handleSaveRepairTeam}
                          disabled={wizardBusy || !canWorkRepair}
                          sx={{
                            flex: 1,
                            minWidth: 0,
                            px: 2,
                            py: 1.25,
                            borderRadius: '10px',
                            fontSize: 15,
                            fontWeight: 700,
                            bgcolor: '#d4e8dc',
                            color: '#0b3f27',
                            boxShadow: 'none',
                            '&:hover': {
                              bgcolor: '#c3ddcf',
                              boxShadow: 'none',
                            },
                            '&.Mui-disabled': {
                              bgcolor: '#d4e8dc',
                              color: '#0b3f27',
                              opacity: 0.55,
                            },
                          }}
                        >
                          {wizardBusy ? 'กำลังบันทึก...' : 'บันทึกรายชื่อและส่งให้ผู้แจ้ง'}
                        </Button>
                      </Stack>

                      {selectedParticipants.length === 0 ? (
                        <Box
                          sx={{
                            px: 2,
                            py: 2.25,
                            borderRadius: '10px',
                            border: `1px dashed ${MC_COLORS.inputBorder}`,
                            bgcolor: MC_COLORS.surfaceSoft,
                            textAlign: 'center',
                            fontSize: 13,
                            color: '#33463a',
                          }}
                        >
                          ยังไม่มีผู้ปฏิบัติงานร่วมในรอบนี้
                        </Box>
                      ) : (
                        <Box
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: {
                              xs: '1fr',
                              md: 'repeat(2, minmax(0, 1fr))',
                            },
                            gap: 1,
                          }}
                        >
                          {selectedParticipants.map(({ key, name, member }) => (
                            <Box
                              key={key}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.1,
                                px: 1.25,
                                py: 1,
                                borderRadius: '10px',
                                border: `1px solid ${MC_COLORS.greenBorder}`,
                                bgcolor: '#ffffff',
                              }}
                            >
                              <Box
                                sx={{
                                  width: 34,
                                  height: 34,
                                  borderRadius: '50%',
                                  bgcolor: TH_SOFT_GREEN,
                                  color: MC_COLORS.greenText,
                                  display: 'grid',
                                  placeItems: 'center',
                                  fontSize: 13.5,
                                  fontWeight: 800,
                                  flexShrink: 0,
                                }}
                              >
                                {memberInitial(member?.fullName ?? name, member?.nickname)}
                              </Box>
                              <Box sx={{ minWidth: 0, flex: 1 }}>
                                <Typography
                                  sx={{
                                    fontSize: 13,
                                    fontWeight: 700,
                                    color: MC_COLORS.textPrimary,
                                    lineHeight: 1.4,
                                    overflowWrap: 'anywhere',
                                  }}
                                >
                                  {maskPersonName(name)}
                                  {member?.nickname ? ` (${member.nickname})` : ''}
                                </Typography>
                                {member && (
                                  <Typography
                                    sx={{
                                      fontSize: 11.5,
                                      color: MC_COLORS.textSecondary,
                                      lineHeight: 1.45,
                                      overflowWrap: 'anywhere',
                                    }}
                                  >
                                    {[
                                      maskEmployeeCode(member.employeeCode),
                                      member.department,
                                      member.position,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </Typography>
                                )}
                              </Box>
                              <IconButton
                                size="small"
                                aria-label={`นำ ${name} ออก`}
                                disabled={!canWorkRepair}
                                onClick={() => removeParticipant(name)}
                                sx={{
                                  color: '#8a9c92',
                                  flexShrink: 0,
                                  '&:hover': { color: MC_COLORS.danger, bgcolor: MC_COLORS.overdueBg },
                                }}
                              >
                                <Iconify icon="mingcute:close-line" width={17} />
                              </IconButton>
                            </Box>
                          ))}
                        </Box>
                      )}

                      <Box sx={{ mt: 1.75 }}>
                        <Typography sx={{ fontSize: 13, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 0.75 }}>
                          ค้นหาและเพิ่มรายชื่อ
                        </Typography>
                        <TextField
                          fullWidth
                          size="small"
                          placeholder="ค้นหารหัสพนักงาน ชื่อ ชื่อเล่น แผนก หรือตำแหน่ง"
                          value={teamMemberSearch}
                          onChange={(e) => setTeamMemberSearch(e.target.value)}
                          disabled={teamMembersLoading}
                          sx={{
                            '& .MuiOutlinedInput-root': {
                              bgcolor: '#ffffff',
                              borderRadius: '12px',
                              fontSize: 15,
                              fontWeight: 600,
                              color: MC_COLORS.textPrimary,
                              '& fieldset': { borderColor: TH_WIZARD_BORDER },
                              '&:hover fieldset': { borderColor: MC_COLORS.inputBorderHover },
                              '&.Mui-focused fieldset': { borderColor: MC_COLORS.greenText },
                              '& input': { py: 1.45, px: 1.75 },
                              '& input::placeholder': {
                                color: MC_COLORS.textSecondary,
                                opacity: 1,
                                fontWeight: 600,
                              },
                            },
                          }}
                        />
                      </Box>

                      {teamMembersError && (
                        <Alert severity="error" sx={{ mt: 1.25, fontSize: 12.5 }}>
                          {teamMembersError}
                        </Alert>
                      )}

                      {teamMembersLoading ||
                      (!teamMembersLoaded && !teamMembersError) ? (
                        <Typography
                          sx={{
                            mt: 1.25,
                            py: 1.75,
                            borderRadius: '10px',
                            bgcolor: MC_COLORS.surfaceSoft,
                            textAlign: 'center',
                            fontSize: 12.5,
                            color: MC_COLORS.textSecondary,
                          }}
                        >
                          กำลังโหลดรายชื่อพนักงาน...
                        </Typography>
                      ) : filteredTeamMembers.length === 0 ? (
                        <Typography
                          sx={{
                            mt: 1.25,
                            py: 1.75,
                            borderRadius: '10px',
                            bgcolor: MC_COLORS.surfaceSoft,
                            textAlign: 'center',
                            fontSize: 12.5,
                            color: MC_COLORS.textSecondary,
                          }}
                        >
                          ไม่พบรายชื่อที่ค้นหา
                        </Typography>
                      ) : (
                        <Box
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: {
                              xs: '1fr',
                              md: 'repeat(2, minmax(0, 1fr))',
                            },
                            gap: 1,
                            mt: 1.1,
                            maxHeight: { xs: 380, md: 360 },
                            overflowY: 'auto',
                            pr: 0.5,
                          }}
                        >
                          {filteredTeamMembers.map((member) => {
                            const selected = selectedParticipantNames.includes(member.fullName);
                            const meta = [
                              maskEmployeeCode(member.employeeCode),
                              member.department,
                              member.position,
                            ]
                              .filter(Boolean)
                              .join(' · ');
                            const unavailable = member.accountStatus !== 'ใช้งาน';
                            const disabled = !canWorkRepair || unavailable;
                            return (
                              <Box
                                key={member.id}
                                component="label"
                                sx={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: 1.1,
                                  px: 1.25,
                                  py: 1.1,
                                  minHeight: 76,
                                  borderRadius: '12px',
                                  border: `1px solid ${selected ? '#9fc2ad' : '#dbe6df'}`,
                                  bgcolor: selected ? MC_COLORS.surfaceTint : '#ffffff',
                                  cursor: disabled ? 'not-allowed' : 'pointer',
                                  opacity: unavailable ? 0.6 : 1,
                                  transition: 'border-color 0.15s, background-color 0.15s',
                                  ...(!disabled && {
                                    '&:hover': { borderColor: MC_COLORS.inputBorderHover, bgcolor: MC_COLORS.surfaceSoft },
                                  }),
                                }}
                              >
                                <Checkbox
                                  size="small"
                                  checked={selected}
                                  disabled={disabled}
                                  onChange={() => toggleTeamMember(member)}
                                  sx={{
                                    p: 0,
                                    ml: 0.35,
                                    flexShrink: 0,
                                    '& .MuiSvgIcon-root': { fontSize: 20, color: '#9aada2' },
                                    '&.Mui-checked': { color: MC_COLORS.greenText },
                                    '&.Mui-disabled': { color: '#c4d1c9' },
                                  }}
                                />
                                <Box
                                  sx={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: '50%',
                                    bgcolor: TH_SOFT_GREEN,
                                    color: MC_COLORS.greenText,
                                    display: 'grid',
                                    placeItems: 'center',
                                    fontSize: 14,
                                    fontWeight: 800,
                                    flexShrink: 0,
                                  }}
                                >
                                  {memberInitial(member.fullName, member.nickname)}
                                </Box>
                                <Box sx={{ minWidth: 0, flex: 1 }}>
                                  <Typography
                                    sx={{
                                      fontSize: { xs: 13, md: 13.5 },
                                      fontWeight: 800,
                                      color: MC_COLORS.textPrimary,
                                      lineHeight: 1.35,
                                      overflowWrap: 'anywhere',
                                    }}
                                  >
                                    {maskPersonName(member.fullName)}
                                    {member.nickname ? ` (${member.nickname})` : ''}
                                  </Typography>
                                  <Typography
                                    sx={{
                                      fontSize: { xs: 12, md: 12.5 },
                                      color: MC_COLORS.textSecondary,
                                      lineHeight: 1.45,
                                      mt: 0.15,
                                      overflowWrap: 'anywhere',
                                    }}
                                  >
                                    {meta || '-'}
                                  </Typography>
                                  {unavailable && (
                                    <Typography sx={{ fontSize: 11, color: MC_COLORS.danger, mt: 0.15 }}>
                                      บัญชีถูกระงับ
                                    </Typography>
                                  )}
                                </Box>
                              </Box>
                            );
                          })}
                        </Box>
                      )}

                      <Typography
                        sx={{
                          mt: 1.75,
                          textAlign: 'center',
                          fontSize: { xs: 12, md: 12.5 },
                          lineHeight: 1.75,
                          color: '#2f4538',
                          maxWidth: 620,
                          mx: 'auto',
                        }}
                      >
                        แสดงชื่อจริงและปกปิดเฉพาะบางส่วนของนามสกุลตาม PDPA ·
                        สามารถค้นหาและติ๊กเลือกได้ · สามารถเพิ่มหรือนำรายชื่อออกได้จนกว่าจะปิดจ๊อบ
                      </Typography>
                    </>
                  )}

                  {repairStep === 4 && (
                    <>
                      <Box
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          px: 1.5,
                          py: 0.45,
                          borderRadius: 99,
                          bgcolor: MC_COLORS.greenMid,
                          color: '#ffffff',
                          fontSize: 12.5,
                          fontWeight: 700,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ขั้นตอนสุดท้าย
                      </Box>
                      <Typography
                        sx={{
                          mt: 1.25,
                          fontSize: { xs: 18, md: 20 },
                          fontWeight: 700,
                          color: MC_COLORS.textPrimary,
                          lineHeight: 1.35,
                        }}
                      >
                        ปิดงานและส่งตรวจรับ
                      </Typography>
                      <Typography
                        sx={{
                          mt: 0.5,
                          mb: 1.75,
                          fontSize: { xs: 13, md: 14 },
                          color: MC_COLORS.textSecondary,
                          lineHeight: 1.6,
                        }}
                      >
                        ตรวจสอบข้อมูลการซ่อมและรายชื่อผู้ปฏิบัติงานร่วม จากนั้นกดถ่ายหรือเลือกรูปผลงานหลังซ่อมก่อนยื่นยัน
                      </Typography>

                      {!canSubmitToReporter && (
                        <Alert severity="warning" sx={{ mb: 1.5, fontSize: 12.5 }}>
                          {!isSubmittableStatus
                            ? 'กรุณาบันทึกสถานะกำลังซ่อมในขั้นตอนที่ 2 ก่อน จึงจะส่งตรวจรับได้'
                            : 'กรุณากรอกรายละเอียดและสาเหตุในขั้นตอนที่ 2 ก่อน จึงจะส่งตรวจรับได้'}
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
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          p: { xs: 1.25, md: 1.5 },
                          borderRadius: '10px',
                          bgcolor: '#ffffff',
                          border: `1.5px dashed ${closingErrorsShown && !hasClosingPhoto ? MC_COLORS.danger : '#b7c9be'}`,
                        }}
                      >
                        <Box
                          sx={{
                            width: 46,
                            height: 46,
                            flexShrink: 0,
                            borderRadius: '10px',
                            bgcolor: TH_SOFT_GREEN,
                            color: MC_COLORS.greenText,
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          <Iconify icon="solar:gallery-wide-bold" width={24} />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            sx={{
                              fontSize: 14.5,
                              fontWeight: 700,
                              color: closingErrorsShown && !hasClosingPhoto ? MC_COLORS.danger : MC_COLORS.textPrimary,
                            }}
                          >
                            {closingFiles.length > 0
                              ? `แนบรูปแล้ว ${closingFiles.length} รูป`
                              : existingClosingPhotoCount > 0
                                ? 'มีรูปหลังซ่อมในระบบแล้ว'
                                : 'ยังไม่ได้แนบรูป'}
                          </Typography>
                          <Typography
                            sx={{ mt: 0.15, fontSize: 12.5, color: MC_COLORS.textSecondary }}
                          >
                            {closingFiles.length > 0
                              ? 'ดูหรือลบรูปด้านล่างได้ก่อนส่งตรวจรับ'
                              : existingClosingPhotoCount > 0
                                ? `มีรูปหลังซ่อมในระบบแล้ว ${existingClosingPhotoCount} รูป · ถ่ายเพิ่มหรือเลือกภาพใหม่ได้`
                                : 'ถ่ายรูปใหม่หรือเลือกภาพที่มีอยู่'}
                          </Typography>
                        </Box>
                      </Box>
                      {closingFiles.length > 0 && (
                        <PhotoAttachmentGrid
                          files={closingFiles}
                          onRemove={removeClosingFile}
                          removeAriaLabel="ลบรูปปิดงาน"
                          sx={{ mt: 1.25 }}
                        />
                      )}

                      <Box
                        sx={{
                          display: 'grid',
                          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                          gap: 1.25,
                          mt: 1.25,
                        }}
                      >
                        <Button
                          onClick={() => setClosingCameraOpen(true)}
                          disabled={!canWorkRepair}
                          sx={{
                            ...mcDarkBtnSx,
                            bgcolor: MC_COLORS.greenMid,
                            display: 'flex',
                            justifyContent: 'flex-start',
                            alignItems: 'center',
                            gap: 1.25,
                            px: 1.75,
                            py: 1.25,
                            borderRadius: '10px',
                            textAlign: 'left',
                            boxShadow: 'none',
                            '&:hover': { bgcolor: '#15573b', boxShadow: 'none' },
                          }}
                        >
                          <Box
                            component="span"
                            sx={{
                              width: 34,
                              height: 34,
                              flexShrink: 0,
                              borderRadius: '8px',
                              bgcolor: 'rgba(255,255,255,0.12)',
                              display: 'grid',
                              placeItems: 'center',
                            }}
                          >
                            <Iconify icon="mc:camera" width={22} />
                          </Box>
                          <Box
                            component="span"
                            sx={{
                              minWidth: 0,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'flex-start',
                            }}
                          >
                            <Typography
                              component="span"
                              sx={{ fontSize: { xs: 14.5, md: 15 }, fontWeight: 700, lineHeight: 1.3 }}
                            >
                              เปิดกล้องถ่ายรูป
                            </Typography>
                            <Typography
                              component="span"
                              sx={{
                                mt: 0.25,
                                fontSize: { xs: 11.5, md: 12 },
                                fontWeight: 500,
                                lineHeight: 1.35,
                                color: 'rgba(255,255,255,0.82)',
                              }}
                            >
                              อนุญาตให้เบราว์เซอร์ใช้กล้อง
                            </Typography>
                          </Box>
                        </Button>
                        <Button
                          onClick={() => closingGalleryRef.current?.click()}
                          disabled={!canWorkRepair}
                          sx={{
                            bgcolor: '#ffffff',
                            color: MC_COLORS.textPrimary,
                            display: 'flex',
                            justifyContent: 'flex-start',
                            alignItems: 'center',
                            gap: 1.25,
                            px: 1.75,
                            py: 1.25,
                            borderRadius: '10px',
                            textAlign: 'left',
                            border: `1px solid ${TH_WIZARD_BORDER}`,
                            boxShadow: 'none',
                            '&:hover': {
                              bgcolor: TH_WIZARD_BG,
                              borderColor: MC_COLORS.inputBorderHover,
                              boxShadow: 'none',
                            },
                          }}
                        >
                          <Box
                            component="span"
                            sx={{
                              width: 34,
                              height: 34,
                              flexShrink: 0,
                              borderRadius: '8px',
                              bgcolor: TH_SOFT_GREEN,
                              color: MC_COLORS.greenText,
                              display: 'grid',
                              placeItems: 'center',
                            }}
                          >
                            <Iconify icon="solar:gallery-wide-bold" width={21} />
                          </Box>
                          <Box
                            component="span"
                            sx={{
                              minWidth: 0,
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'flex-start',
                            }}
                          >
                            <Typography
                              component="span"
                              sx={{ fontSize: { xs: 14.5, md: 15 }, fontWeight: 700, lineHeight: 1.3 }}
                            >
                              เลือกจากเครื่อง
                            </Typography>
                            <Typography
                              component="span"
                              sx={{
                                mt: 0.25,
                                fontSize: { xs: 11.5, md: 12 },
                                fontWeight: 500,
                                lineHeight: 1.35,
                                color: MC_COLORS.textSecondary,
                              }}
                            >
                              เลือกรูปที่บันทึกไว้
                            </Typography>
                          </Box>
                        </Button>
                      </Box>

                      <Typography
                        component="label"
                        htmlFor="submit-password"
                        sx={{
                          display: 'block',
                          mt: 1.75,
                          mb: 0.75,
                          fontSize: { xs: 14, md: 14.5 },
                          fontWeight: 700,
                          color: MC_COLORS.textPrimary,
                        }}
                      >
                        รหัสผ่านบัญชีของคุณ
                      </Typography>
                      <TextField
                        id="submit-password"
                        type="password"
                        fullWidth
                        autoComplete="current-password"
                        value={submitPassword}
                        disabled={!canWorkRepair || wizardBusy}
                        onChange={(e) => setSubmitPassword(e.target.value)}
                        error={closingErrorsShown && !submitPassword}
                        helperText={
                          closingErrorsShown && !submitPassword
                            ? 'กรุณากรอกรหัสผ่านบัญชีของคุณ'
                            : undefined
                        }
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            bgcolor: '#ffffff',
                            borderRadius: '10px',
                            fontSize: 14.5,
                            '& fieldset': { borderColor: MC_COLORS.inputBorder },
                            '&:hover fieldset': { borderColor: MC_COLORS.inputBorderHover },
                            '&.Mui-focused fieldset': { borderColor: MC_COLORS.greenPrimary },
                            '&.Mui-error fieldset': { borderColor: MC_COLORS.danger },
                            '& input': { py: 1.25, px: 1.5 },
                          },
                        }}
                      />

                      <Button
                        fullWidth
                        onClick={handleSubmitToReporter}
                        disabled={wizardBusy || !canWorkRepair}
                        sx={{
                          ...repairOrangeBtnSx,
                          py: { xs: 1.3, md: 1.35 },
                          mt: 1.75,
                        }}
                      >
                        {wizardBusy ? 'กำลังส่ง...' : 'ปิดงานและส่งให้ผู้แจ้งตรวจรับ'}
                      </Button>
                    </>
                  )}
                </Box>
              </Box>
            )}

            {/* Vendor coordination */}
            {isOpenTicket &&
              !isOnHold &&
              (ticket.status === 'waiting_vendor' || ticket.vendorName) && (
                <Box
                  sx={{
                    p: { xs: 2.25, md: 2.75 },
                    borderRadius: '16px',
                    bgcolor: MC_COLORS.surfaceTint,
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                  }}
                >
                  <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.greenDark }}>
                    ประสานงานผู้รับเหมากายนอก
                  </Typography>
                  <Typography
                    sx={{ fontSize: 13, color: MC_COLORS.textSecondary, mt: 0.5, mb: 1.75 }}
                  >
                    เก็บข้อมูลผู้รับเหมา นัดหมาย ใบเสนอราคา และค่าบริการ
                    เพื่อใช้ประกอบการกลับเข้าสู่การซ่อม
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
                  {isReporter ? 'ผู้แจ้งตรวจรับและลงลายเซ็น' : 'รอผู้แจ้งตรวจรับ'}
                </Typography>

                {!isReporter ? (
                  <Alert severity={ticket.reporterId ? 'info' : 'warning'} sx={{ mt: 1.25 }}>
                    {ticket.reporterId
                      ? `รอผู้แจ้ง (${ticket.reporterName}) ลงลายเซ็นตรวจรับจากบัญชีของตนเอง — บัญชีนี้ดูได้อย่างเดียว`
                      : `ใบงานนี้ไม่ได้ผูกกับบัญชีผู้แจ้ง (${ticket.reporterName}) จึงยังไม่มีบัญชีที่ลงลายเซ็นตรวจรับได้`}
                  </Alert>
                ) : (
                  <>
                    <Typography
                      sx={{ fontSize: 13.5, color: MC_COLORS.textSecondary, mt: 0.5, mb: 1.75 }}
                    >
                      ตรวจสอบงานซ่อมและรูปหลังซ่อม หากผ่านให้ลงลายเซ็นเพื่อปิดงานอัตโนมัติ
                      หากไม่ผ่านระบบจะส่งกลับไปซ่อมต่อ
                    </Typography>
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
                          ...(inspectionChoice === 'rejected'
                            ? {
                                bgcolor: MC_COLORS.danger,
                                color: '#fff',
                                '&:hover': { bgcolor: MC_COLORS.dangerDark },
                              }
                            : {}),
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
                      {inspectionChoice === 'rejected'
                        ? 'เหตุผลที่ตรวจรับไม่ผ่าน (จำเป็น)'
                        : 'หมายเหตุ (ถ้ามี)'}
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
                      sx={{
                        ...mcPrimaryBtnSx,
                        mt: 1.75,
                        py: 1.35,
                        borderRadius: '10px',
                        fontSize: 15,
                      }}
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

            {/* Supervisor assignment: once a technician has the job it is not handed to anyone else */}
            {isOpenTicket && !isOnHold && canAssign && hasTechnician && (
              <AssignedTechnicianCard ticket={ticket} />
            )}
            {isOpenTicket && !isOnHold && canAssign && !hasTechnician && (
              <Box
                sx={{
                  p: { xs: 2.25, md: 2.75 },
                  borderRadius: '16px',
                  bgcolor: MC_COLORS.surfaceTint,
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: MC_COLORS.greenText }}>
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
                    bgcolor: canAssignNow ? MC_COLORS.greenPrimary : MC_COLORS.disabledBg,
                    color: canAssignNow ? '#ffffff' : MC_COLORS.disabledText,
                    '&:hover': {
                      bgcolor: canAssignNow ? MC_COLORS.greenHover : MC_COLORS.disabledBg,
                      boxShadow: 'none',
                    },
                    '&.Mui-disabled': {
                      bgcolor: MC_COLORS.disabledBg,
                      color: MC_COLORS.disabledText,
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
            {ticket.durationSteps && ticket.durationSteps.length > 0 ? (
              <Box>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: 'repeat(2, minmax(0, 1fr))',
                      sm: 'repeat(4, minmax(0, 1fr))',
                    },
                    gap: 1.25,
                    mb: 1.25,
                  }}
                >
                  {ticket.durationSteps.map((step, index) => {
                    const isDone = step.state === 'done';
                    const isActive = step.state === 'active';
                    const isPending = step.state === 'pending';
                    return (
                      <Box
                        key={step.key}
                        sx={{
                          minWidth: 0,
                          px: 1.5,
                          py: 1.35,
                          borderRadius: '12px',
                          border: `1px solid ${
                            isActive
                              ? MC_COLORS.greenPrimary
                              : isDone
                                ? MC_COLORS.greenBorder
                                : MC_COLORS.cardBorder
                          }`,
                          bgcolor: isActive ? MC_COLORS.greenSoft : isDone ? MC_COLORS.surfaceSoft : MC_COLORS.surfaceSoft,
                          boxShadow: isActive ? '0 2px 10px rgba(11, 79, 45, 0.10)' : 'none',
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={0.75}
                          alignItems="center"
                          sx={{ minWidth: 0 }}
                        >
                          <Box
                            sx={{
                              width: 22,
                              height: 22,
                              borderRadius: '50%',
                              flexShrink: 0,
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: 11.5,
                              fontWeight: 800,
                              bgcolor: isPending ? MC_COLORS.neutralSoft : MC_COLORS.greenPrimary,
                              color: isPending ? MC_COLORS.textMuted : '#ffffff',
                            }}
                          >
                            {index + 1}
                          </Box>
                          <Typography
                            component="span"
                            sx={{
                              fontSize: 12.5,
                              fontWeight: 700,
                              color: isPending ? MC_COLORS.textMuted : MC_COLORS.textPrimary,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {DURATION_STEP_LABELS[step.key]}
                          </Typography>
                        </Stack>
                        <Typography
                          sx={{
                            mt: 0.9,
                            fontSize: 17,
                            fontWeight: 800,
                            lineHeight: 1.3,
                            color: isPending ? MC_COLORS.textMuted : MC_COLORS.greenDark,
                            fontVariantNumeric: 'tabular-nums',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {durationStepValue(step)}
                        </Typography>
                        <Typography
                          sx={{
                            mt: 0.15,
                            fontSize: 10.5,
                            fontWeight: 600,
                            color: isActive ? MC_COLORS.greenPrimary : MC_COLORS.textMuted,
                          }}
                        >
                          {isActive
                            ? 'กำลังดำเนินการ'
                            : isDone
                              ? step.key === 'closed'
                                ? 'ปิดงานแล้ว'
                                : 'เสร็จแล้ว'
                              : 'ยังไม่ถึงขั้นนี้'}
                        </Typography>
                      </Box>
                    );
                  })}
                </Box>

                <Box
                  sx={{
                    display: 'flex',
                    alignItems: 'stretch',
                    borderRadius: '16px',
                    bgcolor: MC_COLORS.greenSoft,
                    overflow: 'hidden',
                  }}
                >
                  <Box sx={{ width: 5, bgcolor: MC_COLORS.greenPrimary, flexShrink: 0 }} />
                  <Box
                    sx={{
                      px: 2.5,
                      py: 2,
                      flex: 1,
                      display: 'flex',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      columnGap: 2,
                      rowGap: 0.5,
                    }}
                  >
                    <Box>
                      <Typography
                        sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, fontWeight: 600 }}
                      >
                        ระยะเวลาดำเนินการ (รวม 4 ขั้นตอน)
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: 28,
                          fontWeight: 800,
                          color: MC_COLORS.greenDark,
                          lineHeight: 1.25,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {formatDurationSeconds(
                          ticket.totalDurationSeconds ??
                            ticket.durationSteps.reduce((sum, step) => sum + step.seconds, 0)
                        )}
                      </Typography>
                    </Box>
                    <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                      เริ่มแจ้ง {ticket.createdAt}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            ) : (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'stretch',
                  borderRadius: '16px',
                  bgcolor: MC_COLORS.greenSoft,
                  overflow: 'hidden',
                }}
              >
                <Box sx={{ width: 5, bgcolor: MC_COLORS.greenPrimary, flexShrink: 0 }} />
                <Box sx={{ px: 2.5, py: 2.25 }}>
                  <Typography
                    sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, fontWeight: 600 }}
                  >
                    ระยะเวลาดำเนินการ
                  </Typography>
                  <Typography
                    sx={{
                      fontSize: 28,
                      fontWeight: 800,
                      color: MC_COLORS.greenDark,
                      lineHeight: 1.25,
                    }}
                  >
                    {ticket.durationText}
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                    เริ่มแจ้ง {ticket.createdAt}
                  </Typography>
                </Box>
              </Box>
            )}

            {/* Detail grid */}
            <Grid
              container
              spacing={{ xs: 2, md: 2.5 }}
              rowSpacing={2.25}
              sx={{ overflowWrap: 'anywhere' }}
            >
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>ประเภทงาน</Typography>
                <Typography sx={fieldValueSx}>{ticket.category}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>ส่วนงานรับผิดชอบ</Typography>
                <Typography sx={fieldValueSx}>{ticket.section}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>สถานที่ (สาขา)</Typography>
                <Typography sx={fieldValueSx}>{ticket.location || '-'}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>โซน</Typography>
                <Typography sx={fieldValueSx}>{ticket.zone || '-'}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>ผู้แจ้ง</Typography>
                <Typography sx={fieldValueSx}>{ticket.reporterName}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>แผนก</Typography>
                <Typography sx={fieldValueSx}>{ticket.reporterDept || '-'}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>เบอร์โทรผู้แจ้ง</Typography>
                <Typography sx={fieldValueSx}>{ticket.reporterPhone ?? '-'}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>ช่างผู้รับงาน</Typography>
                <Typography sx={fieldValueSx}>{technicianDisplay}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>เบอร์โทรช่าง</Typography>
                <Typography sx={fieldValueSx}>{ticket.technicianPhone ?? '-'}</Typography>
              </Grid>
              <Grid size={6}>
                <Typography sx={fieldLabelSx}>ระดับ</Typography>
                <Typography sx={fieldValueSx}>{ticket.urgency ?? 'ปกติ'}</Typography>
              </Grid>
            </Grid>

            <Divider />

            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{ fontSize: 15, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 0.5 }}
              >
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
                  bgcolor: MC_COLORS.greenSoft,
                  overflow: 'hidden',
                }}
              >
                <Box sx={{ width: 4, bgcolor: MC_COLORS.greenPrimary, flexShrink: 0 }} />
                <Box sx={{ px: 2.25, py: 1.75 }}>
                  <Typography
                    sx={{ fontSize: 13.5, fontWeight: 700, color: MC_COLORS.textPrimary }}
                  >
                    อัปเดตล่าสุดโดย {lastUpdatedBy}
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: MC_COLORS.textSecondary, mt: 0.25 }}>
                    {lastUpdatedAt}
                  </Typography>
                </Box>
              </Box>
            )}

            {/* Admin edit card */}
            {!isActiveRepair && canEdit && (
              <Box
                sx={{
                  p: { xs: 2.25, md: 2.75 },
                  borderRadius: '16px',
                  bgcolor: MC_COLORS.surfaceTint,
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                <Grid container spacing={1.75} alignItems="flex-start">
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography
                      sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary }}
                    >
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
                        <MenuItem value="">
                          {optionsLoading ? 'กำลังโหลด...' : 'ไม่มีข้อมูล'}
                        </MenuItem>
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
                    ใบงานนี้อยู่ระหว่างรออนุมัติยกเลิก แก้ไขไม่ได้จนกว่า Admin จะพิจารณา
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
                      options={options.branches}
                      value={form.location || null}
                      inputValue={form.location}
                      disabled={!canEditNow}
                      onInputChange={(_, value) =>
                        setForm((prev) => ({ ...prev, location: value }))
                      }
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
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, breakdownGroup: e.target.value }))
                      }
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
                  <Typography
                    sx={{
                      mt: 1,
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: MC_COLORS.greenText,
                      textAlign: 'center',
                    }}
                  >
                    บันทึกการแก้ไขเอกสารแล้ว
                  </Typography>
                )}
              </Box>
            )}

            {/* Cancel ticket: admin cancels at once, technicians ask an admin */}
            {isOpenTicket &&
              (canCancelDirect || canRequestCancel || (isOnHold && canReviewCancel)) && (
              <Box
                sx={{
                  p: { xs: 2.25, md: 2.75 },
                  borderRadius: '16px',
                  bgcolor: MC_COLORS.overdueBg,
                  border: `1px solid ${MC_COLORS.overdueBorder}`,
                }}
              >
                <Typography sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.danger }}>
                  {isOnHold
                    ? 'รออนุมัติยกเลิกใบงาน'
                    : canRequestCancel
                      ? 'ส่งคำขอยกเลิกใบงาน'
                      : 'ยกเลิกใบงาน'}
                </Typography>

                {isOnHold ? (
                  <>
                    <Typography sx={{ fontSize: 12.5, color: MC_COLORS.danger, mt: 0.5, mb: 1.5 }}>
                      ใบงานถูกพักไว้ระหว่างรอ Admin พิจารณา อนุมัติแล้วใบงานจะเป็น
                      &quot;ยกเลิกงาน&quot; ไม่อนุมัติจะกลับไปดำเนินการซ่อมต่อในสถานะเดิม
                    </Typography>
                    {pendingCancelRequest && (
                      <Box
                        sx={{
                          p: 1.5,
                          borderRadius: '12px',
                          bgcolor: '#ffffff',
                          border: `1px solid ${MC_COLORS.overdueBorder}`,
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
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1.25}
                        sx={{ mt: 1.75 }}
                      >
                        <Button
                          fullWidth
                          onClick={() => handleReviewCancel('approve')}
                          disabled={!pendingCancelRequest || actionBusy === 'review'}
                          sx={{
                            py: 1.25,
                            borderRadius: '10px',
                            fontSize: 15,
                            fontWeight: 700,
                            bgcolor: MC_COLORS.greenMid,
                            color: '#ffffff',
                            '&:hover': { bgcolor: MC_COLORS.greenPrimary },
                            '&.Mui-disabled': { bgcolor: MC_COLORS.disabledBg, color: MC_COLORS.disabledText },
                          }}
                        >
                          {actionBusy === 'review' ? 'กำลังบันทึก...' : 'อนุมัติยกเลิก'}
                        </Button>
                        <Button
                          fullWidth
                          onClick={() => handleReviewCancel('reject')}
                          disabled={!pendingCancelRequest || actionBusy === 'review'}
                          sx={{
                            py: 1.25,
                            borderRadius: '10px',
                            fontSize: 15,
                            fontWeight: 700,
                            bgcolor: MC_COLORS.danger,
                            color: '#ffffff',
                            '&:hover': { bgcolor: MC_COLORS.dangerDark },
                            '&.Mui-disabled': { bgcolor: MC_COLORS.disabledBg, color: MC_COLORS.disabledText },
                          }}
                        >
                          ไม่อนุมัติ
                        </Button>
                      </Stack>
                    ) : (
                      <Typography sx={{ mt: 1.5, fontSize: 12.5, color: MC_COLORS.textSecondary }}>
                        รอ Admin อนุมัติหรือไม่อนุมัติคำขอนี้
                      </Typography>
                    )}
                  </>
                ) : (
                  <>
                    <Typography sx={{ fontSize: 12.5, color: MC_COLORS.danger, mt: 0.5, mb: 1.75 }}>
                      {canCancelDirect
                        ? 'Admin ยกเลิกได้ทันที ใบงานจะไม่ถูกลบ และระบบจะบันทึกผู้ยกเลิก วันเวลา และเหตุผลไว้ในประวัติ'
                        : canRequestCancel
                          ? 'คำขอจะถูกส่งให้ Admin อนุมัติก่อน ระหว่างรออนุมัติใบงานจะถูกพักไว้'
                          : 'เฉพาะ Admin ยกเลิกใบงานได้ทันที ช่างผู้ซ่อมส่งคำขอยกเลิกได้'}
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
                        bgcolor: canCancelNow ? MC_COLORS.danger : MC_COLORS.disabledBg,
                        color: canCancelNow ? '#ffffff' : MC_COLORS.disabledText,
                        '&:hover': {
                          bgcolor: canCancelNow ? MC_COLORS.dangerDark : MC_COLORS.disabledBg,
                          boxShadow: 'none',
                        },
                        '&.Mui-disabled': {
                          bgcolor: MC_COLORS.disabledBg,
                          color: MC_COLORS.disabledText,
                          opacity: 1,
                        },
                      }}
                    >
                      {actionBusy === 'cancel'
                        ? canCancelDirect
                          ? 'กำลังยกเลิก...'
                          : 'กำลังส่งคำขอ...'
                        : canCancelDirect
                          ? 'ยกเลิกใบงาน'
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
                  bgcolor: MC_COLORS.surfaceTint,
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
                    <Typography
                      sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary }}
                    >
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
                  ดูสถานะและประวัติได้ทุกคน · การอัปเดตสงวนให้ช่างผู้รับผิดชอบ ผู้ปฏิบัติงานร่วม และ
                  Admin
                </Box>

                <Box sx={{ px: { xs: 2.25, md: 2.75 }, py: 2.25 }}>
                  <Typography
                    sx={{ fontSize: 14.5, fontWeight: 600, color: MC_COLORS.textPrimary, mb: 1.5 }}
                  >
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
                          <Typography
                            sx={{ fontSize: 12, color: MC_COLORS.textSecondary, mt: 0.25 }}
                          >
                            {log.at}
                          </Typography>
                          <Typography sx={{ fontSize: 13.5, mt: 0.75, whiteSpace: 'pre-line' }}>
                            {log.detail}
                          </Typography>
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
                  bgcolor: MC_COLORS.surfaceTint,
                  border: `1px solid ${MC_COLORS.cardBorder}`,
                }}
              >
                <Typography
                  sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 2 }}
                >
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
                        <Typography
                          sx={{
                            fontSize: 14.5,
                            fontWeight: 700,
                            color: MC_COLORS.greenDark,
                            mt: 0.5,
                          }}
                        >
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
                        {ticket.inspectionResult === 'rejected' ? 'เหตุผลที่ไม่ผ่าน' : 'หมายเหตุ'}:{' '}
                        {ticket.inspectionNote}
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
                          maxWidth: 'min(320px, 100%)',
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

            {/* Before / after photos */}
            <Box
              sx={{
                p: { xs: 2.25, md: 2.75 },
                borderRadius: '16px',
                bgcolor: MC_COLORS.surfaceTint,
                border: `1px solid ${MC_COLORS.cardBorder}`,
              }}
            >
              <Typography
                sx={{ fontSize: 18, fontWeight: 700, color: MC_COLORS.textPrimary, mb: 2 }}
              >
                รูปก่อน–หลังซ่อม
              </Typography>
              <TicketPhotos key={ticket.id} photos={ticket.photos} />
            </Box>
          </Stack>
        </Box>

        {/* Below the scrolling part, so it is in view wherever the pressed button is */}
        {error && (
          <Alert
            severity="error"
            onClose={() => setError(null)}
            sx={{
              flexShrink: 0,
              borderRadius: 0,
              borderTop: `1px solid ${MC_COLORS.overdueBorder}`,
              pb: 'calc(6px + env(safe-area-inset-bottom))',
            }}
          >
            {error}
          </Alert>
        )}
      </Drawer>
      <CameraCaptureModal
        open={closingCameraOpen}
        onClose={() => setClosingCameraOpen(false)}
        onCapture={handleClosingCameraCapture}
      />
      {confirmDialog}
    </>
  );
}
