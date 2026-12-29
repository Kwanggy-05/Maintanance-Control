import type { RealtimeReportState } from './use-realtime-report';

import { Iconify } from 'src/components/iconify';

import { s } from '../mobile/mobile-ui';
import { TICKET_STATUS_META } from '../theme';
import { useJobList, useTicketPhotos } from './use-job-list';
import { ImagePreviewDialog } from '../components/image-preview';

// ----------------------------------------------------------------------

export function MobileJobList({ report }: { report: RealtimeReportState }) {
  const list = useJobList(report.report.tickets, report.path);
  const photos = useTicketPhotos();

  return (
    <section className={`${s.card} ${s.cardPad} ${s.mb12}`}>
      <h2 className={s.cardTitle}>รายการใบแจ้งซ่อม</h2>
      <p className={s.sectionSub}>{list.countText}</p>
      <input
        className={`${s.miniInput} ${s.mt10}`}
        type="search"
        placeholder="ค้นหาเลขใบงาน อาการ ผู้แจ้ง หรือช่าง"
        aria-label="ค้นหาในรายการใบแจ้งซ่อม"
        value={list.search}
        onChange={(event) => list.setSearch(event.target.value)}
      />
      <div className={s.mt12}>
        {list.found.length === 0 ? (
          <div className={s.emptyBox}>{list.emptyText}</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {list.shown.map((ticket) => {
              const reporterPhoto = (ticket.photos ?? []).find(
                (photo) => photo.type === 'reporter_photo'
              );
              const closingPhoto = (ticket.photos ?? []).find(
                (photo) => photo.type === 'closing_photo'
              );
              return (
                <article
                  key={ticket.id}
                  className={s.card}
                  style={{ padding: 11, borderRadius: 14 }}
                >
                  <div className={s.docHead}>
                    <div>
                      <button
                        type="button"
                        onClick={() => void report.copyTicketId(ticket.id)}
                        aria-label={`คัดลอกเลขใบงาน ${ticket.id}`}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          minHeight: 36,
                          padding: 0,
                          border: 0,
                          background: 'none',
                          cursor: 'pointer',
                          color: 'inherit',
                          font: 'inherit',
                        }}
                      >
                        <b>{ticket.id}</b>
                        <Iconify icon="solar:copy-bold" width={13} />
                      </button>
                      <small>
                        {ticket.createdAt} · {ticket.category}
                      </small>
                    </div>
                    <span
                      className={s.pill}
                      style={{
                        background: TICKET_STATUS_META[ticket.status].bgColor,
                        borderColor: TICKET_STATUS_META[ticket.status].borderColor,
                        color: TICKET_STATUS_META[ticket.status].textColor,
                      }}
                    >
                      {TICKET_STATUS_META[ticket.status].label}
                    </span>
                  </div>
                  <p className={s.docIssue}>{ticket.issue}</p>
                  <div className={s.docMeta}>
                    <div>
                      <span>ผู้แจ้ง / แผนก</span>
                      <b>
                        {ticket.reporterName} · {ticket.reporterDept}
                      </b>
                    </div>
                    <div>
                      <span>สถานที่ / โซน</span>
                      <b>
                        {ticket.location || '-'}
                        {ticket.zone ? ` · ${ticket.zone}` : ''}
                      </b>
                    </div>
                    <div>
                      <span>ช่างผู้รับงาน</span>
                      <b>{ticket.technicianName}</b>
                    </div>
                    <div>
                      <span>ระยะเวลา</span>
                      <b>{ticket.durationText}</b>
                    </div>
                  </div>
                  <div className={`${s.grid2} ${s.mt10}`}>
                    {[
                      { photo: reporterPhoto, label: 'รูปแจ้งซ่อม' },
                      { photo: closingPhoto, label: 'รูปหลังซ่อม' },
                    ].map((slot) => {
                      const photo = slot.photo;
                      return (
                        <div key={slot.label}>
                          <div className={s.docPhoto}>
                            {photo ? (
                              <button
                                type="button"
                                className={s.docPhotoOpen}
                                aria-label={`ดูตัวอย่าง${photo.fileName || slot.label}`}
                                onClick={() => photos.open(ticket, photo.id)}
                              >
                                <img
                                  className={s.docPhotoImg}
                                  src={photo.url}
                                  alt={photo.fileName || slot.label}
                                />
                              </button>
                            ) : (
                              slot.label
                            )}
                          </div>
                          <span className={s.docPhotoLabel}>{slot.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
      {list.canShowMore && (
        <button
          type="button"
          className={`${s.btn} ${s.btnOutline} ${s.mt10}`}
          style={{ width: '100%' }}
          onClick={() => list.toggleShowAll()}
        >
          {list.showAll ? 'แสดง 10 รายการแรก' : `ดูทั้งหมด (${list.found.length} รายการ)`}
        </button>
      )}
      <ImagePreviewDialog {...photos.dialog} />
    </section>
  );
}
