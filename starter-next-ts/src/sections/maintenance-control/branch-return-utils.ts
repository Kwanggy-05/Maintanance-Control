import type { BranchTransferDocView, BranchTransferItemView } from './types';

// ----------------------------------------------------------------------

export type BranchReturnAction = 'return' | 'receive' | 'cancel';
export type DraftQtyMap = Record<string, string>;
export type ReturnType = 'loan_return' | 'assembly_receive' | 'cancel';

export const BRANCH_RETURN_MODE_LABEL: Record<BranchTransferDocView['mode'], string> = {
  branch: 'จ่ายสาขา',
  loan: 'ยืมทดสอบ',
  assembly: 'นำไปประกอบ',
};

export const BRANCH_RETURN_ACTION_LABEL: Record<BranchReturnAction, string> = {
  return: 'คืนของยืมทดสอบ',
  receive: 'รับสินค้าชุดหลังประกอบ',
  cancel: 'ยกเลิกใบเบิก',
};

export function returnedQtyOf(item: BranchTransferItemView): number {
  const value = Number(item.returnedQty ?? 0);
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(item.qty, Math.floor(value));
}

export function itemRemainingQty(item: BranchTransferItemView): number {
  return Math.max(0, item.qty - returnedQtyOf(item));
}

export function primaryReturnAction(doc: BranchTransferDocView): BranchReturnAction {
  if (doc.mode === 'loan') return 'return';
  if (doc.mode === 'assembly') return 'receive';
  return 'cancel';
}

/** Whether the document still has something to return, receive, or cancel. */
export function hasPendingWork(doc: BranchTransferDocView): boolean {
  return doc.status === 'confirmed' && doc.items.length > 0 && cancelLines(doc).length > 0;
}

export function filterReturnDocs(
  docs: BranchTransferDocView[],
  query: string
): BranchTransferDocView[] {
  const q = query.trim().toLowerCase();
  if (!q) return docs;
  return docs.filter((doc) => {
    const action = primaryReturnAction(doc);
    return [
      doc.docNo,
      doc.destBranchName,
      doc.sourceBranchName,
      doc.transferAt,
      doc.keyerName,
      BRANCH_RETURN_MODE_LABEL[doc.mode],
      BRANCH_RETURN_ACTION_LABEL[action],
      ...doc.items.map((item) => `${item.partCode} ${item.partName}`),
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

export function docProgress(doc: BranchTransferDocView) {
  const total = doc.items.reduce((sum, item) => sum + item.qty, 0);
  const done = doc.items.reduce((sum, item) => sum + returnedQtyOf(item), 0);
  return { total, done, remaining: Math.max(0, total - done) };
}

/** Items still owed for a cancellation: remaining qty for loans/assembly, full qty for branch issues. */
export function cancelLines(doc: BranchTransferDocView) {
  return doc.items
    .map((item) => ({
      item,
      qty: doc.mode === 'branch' ? item.qty : itemRemainingQty(item),
    }))
    .filter((line) => line.qty > 0);
}

export function draftQtyValue(draft: DraftQtyMap, item: BranchTransferItemView): number {
  const raw = draft[item.id];
  if (raw === undefined || raw.trim() === '') return 0;
  const value = Number(raw);
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.floor(value));
}

export function isDraftQtyValid(
  draft: DraftQtyMap,
  item: BranchTransferItemView
): boolean {
  const raw = draft[item.id];
  if (raw === undefined || raw.trim() === '') return true;
  const value = Number(raw);
  return Number.isInteger(value) && value >= 0 && value <= itemRemainingQty(item);
}

export function returnTypeForAction(action: BranchReturnAction): ReturnType {
  if (action === 'return') return 'loan_return';
  if (action === 'receive') return 'assembly_receive';
  return 'cancel';
}

export function buildReturnItems(
  doc: BranchTransferDocView,
  action: BranchReturnAction,
  draft: DraftQtyMap
): { partId: number; qty: number }[] {
  if (action === 'cancel') {
    return cancelLines(doc).map((line) => ({
      partId: Number(line.item.partId),
      qty: line.qty,
    }));
  }
  return doc.items
    .map((item) => ({
      partId: Number(item.partId),
      qty: draftQtyValue(draft, item),
    }))
    .filter((line) => line.qty > 0);
}
