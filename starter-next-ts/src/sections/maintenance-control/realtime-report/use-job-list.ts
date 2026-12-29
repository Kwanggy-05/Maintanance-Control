import type { RepairTicket } from '../mock-data';
import type { ImagePreviewTarget } from '../components/image-preview';

import { useMemo, useState, useEffect } from 'react';

import { TICKET_STATUS_META } from '../theme';

// ----------------------------------------------------------------------

const FIRST_ROWS = 10;

/** Searching in the list of tickets, and showing its first rows or all of them. */
export function useJobList(tickets: RepairTicket[], filterKey: string) {
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);

  const found = useMemo(() => {
    const wanted = search.trim().toLowerCase();
    if (!wanted) return tickets;
    return tickets.filter((ticket) =>
      [
        ticket.id,
        ticket.issue,
        ticket.reporterName,
        ticket.reporterDept,
        ticket.category,
        TICKET_STATUS_META[ticket.status].label,
        ticket.technicianName,
        ticket.location ?? '',
        ticket.zone ?? '',
        ticket.reporterPhone ?? '',
      ].some((value) => value.toLowerCase().includes(wanted))
    );
  }, [tickets, search]);

  useEffect(() => setShowAll(false), [search, filterKey]);

  const shown = showAll ? found : found.slice(0, FIRST_ROWS);
  return {
    search,
    setSearch,
    found,
    shown,
    showAll,
    toggleShowAll: () => setShowAll((current) => !current),
    canShowMore: found.length > FIRST_ROWS,
    countText: `แสดง ${shown.length} จาก ${found.length} งาน${
      search.trim() ? ` · ไฟล์ส่งออกมีครบทั้ง ${tickets.length} งาน` : ''
    }`,
    emptyText: tickets.length === 0 ? 'ไม่พบงานตามตัวกรองที่เลือก' : 'ไม่พบงานที่ตรงกับคำค้นหา',
  };
}

/** The photos of one ticket, opened at the one that was pressed. */
export function useTicketPhotos() {
  const [opened, setOpened] = useState<{ items: ImagePreviewTarget[]; index: number } | null>(null);

  const open = (ticket: RepairTicket, photoId: string) => {
    const photos = ticket.photos ?? [];
    setOpened({
      items: photos.map((photo) => ({
        kind: 'url',
        url: photo.url,
        title:
          photo.fileName ||
          (photo.type === 'closing_photo' ? 'รูปหลังซ่อม / ปิดงาน' : 'รูปแจ้งซ่อม'),
      })),
      index: Math.max(
        0,
        photos.findIndex((photo) => photo.id === photoId)
      ),
    });
  };

  const move = (step: number) =>
    setOpened(
      (current) =>
        current && {
          ...current,
          index: (current.index + step + current.items.length) % current.items.length,
        }
    );

  const several = (opened?.items.length ?? 0) > 1;
  return {
    open,
    /** Props for `ImagePreviewDialog`. */
    dialog: {
      target: opened?.items[opened.index] ?? null,
      onClose: () => setOpened(null),
      onPrev: several ? () => move(-1) : undefined,
      onNext: several ? () => move(1) : undefined,
      positionLabel: several && opened ? `${opened.index + 1} / ${opened.items.length}` : undefined,
    },
  };
}
