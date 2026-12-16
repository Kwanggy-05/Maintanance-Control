'use client';

import { useMemo, useState } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Select from '@mui/material/Select';
import Collapse from '@mui/material/Collapse';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';

import {
  FREQUENT_ISSUES,
  INITIAL_TICKETS,
  MONTHLY_COST_SUMMARY,
} from './mock-data';
import {
  MC_COLORS,
  TICKET_STATUS_META,
  mcCardSx,
  mcDarkBtnSx,
  mcOutlinedBtnSx,
} from './theme';
import { McPageShell } from './components/mc-shell';

// ----------------------------------------------------------------------

const formatBaht = (val: number) =>
  `฿${val.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function HistoryView() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [rangeMode, setRangeMode] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      INITIAL_TICKETS.filter((t) => {
        const matchCat = category === 'all' || t.category === category;
        const q = search.trim().toLowerCase();
        const matchQ =
          !q ||
          t.id.toLowerCase().includes(q) ||
          t.issue.toLowerCase().includes(q) ||
          t.reporterName.toLowerCase().includes(q);
        return matchCat && matchQ;
      }),
    [search, category]
  );

  const totalParts = filtered.reduce((acc, t) => acc + t.partsCost, 0);
  const totalVat = filtered.reduce((acc, t) => acc + t.vatCost, 0);
  const totalExtra = filtered.reduce((acc, t) => acc + t.extraCost, 0);
  const grandTotal = totalParts + totalVat + totalExtra;

  return (
    <McPageShell
      title="ประวัติการซ่อมและค่าใช้จ่าย"
      subtitle="ติดตาม ควบคุม และจัดการงานซ่อมแบบ Real-time"
    >
      {/* Search & filter card matching 15.png */}
      <Box sx={{ ...mcCardSx, p: 2.5, mb: 2.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>
          ค้นหาและกรองประวัติ
        </Typography>
        <Grid container spacing={2} alignItems="flex-end">
          <Grid size={{ xs: 12, md: 9 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              ค้นหาใบงาน
            </Typography>
            <TextField
              fullWidth
              size="small"
              placeholder="เลขใบงาน อาการ อุปกรณ์ ผู้แจ้ง ช่าง หรือสถานะ"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: '10px', bgcolor: '#fbfcfb' } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 3 }}>
            <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>
              ประเภทงาน
            </Typography>
            <Select
              fullWidth
              size="small"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              sx={{ borderRadius: '10px' }}
            >
              <MenuItem value="all">ทั้งหมด</MenuItem>
              <MenuItem value="งานไอที">งานไอที</MenuItem>
              <MenuItem value="งานซ่อมบำรุงทั่วไป">งานซ่อมบำรุงทั่วไป</MenuItem>
              <MenuItem value="งานสาธารณูปโภค">งานสาธารณูปโภค</MenuItem>
              <MenuItem value="งานไฟฟ้า">งานไฟฟ้า</MenuItem>
              <MenuItem value="งานซ่อม ASRS">งานซ่อม ASRS</MenuItem>
              <MenuItem value="งานไฟฟ้า">งานไฟฟ้า</MenuItem>
              <MenuItem value="งาน PM ASRS">งาน PM ASRS</MenuItem>
            </Select>
          </Grid>
        </Grid>

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={1.5}
          sx={{ mt: 2 }}
        >
          <Stack direction="row" spacing={1}>
            {[
              { key: 'all', label: 'ทั้งหมด' },
              { key: 'day', label: 'รายวัน' },
              { key: 'month', label: 'รายเดือน' },
              { key: 'year', label: 'รายปี' },
            ].map((m) => (
              <Button
                key={m.key}
                size="small"
                onClick={() => setRangeMode(m.key)}
                sx={rangeMode === m.key ? mcDarkBtnSx : mcOutlinedBtnSx}
              >
                {m.label}
              </Button>
            ))}
          </Stack>
          <Stack direction="row" spacing={1}>
            <Button size="small" variant="outlined" sx={mcOutlinedBtnSx}>
              ส่งออก CSV
            </Button>
            <Button size="small" variant="outlined" sx={mcOutlinedBtnSx}>
              พิมพ์รายงาน
            </Button>
          </Stack>
        </Stack>
      </Box>

      {/* 5 KPI cards matching 15.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { label: 'ใบงานที่พบ', value: '320', sub: 'ทุกสถานะ', highlight: false },
          { label: 'ปิดงานแล้ว', value: '264', sub: '82%', highlight: false },
          { label: 'อะไหล่ที่เปลี่ยน', value: '38', sub: 'หน่วย', highlight: false },
          { label: 'ค่าอะไหล่ก่อน VAT', value: formatBaht(totalParts), sub: `VAT ${formatBaht(totalVat)}`, highlight: false },
          { label: 'ค่าใช้จ่ายรวมทุกใบงาน', value: formatBaht(grandTotal), sub: `อะไหล่ ${formatBaht(totalParts)} + เพิ่มเติม ${formatBaht(totalExtra)}`, highlight: true },
        ].map((k) => (
          <Grid key={k.label} size={{ xs: 6, md: 2.4 }}>
            <Box
              sx={{
                ...mcCardSx,
                p: 2.25,
                height: '100%',
                ...(k.highlight && {
                  bgcolor: MC_COLORS.yellowSoft,
                  borderColor: MC_COLORS.yellowBorder,
                }),
              }}
            >
              <Typography variant="caption" sx={{ color: k.highlight ? MC_COLORS.yellowText : MC_COLORS.textSecondary, fontWeight: 700 }}>
                {k.label}
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 800, color: MC_COLORS.greenDark, my: 0.5 }}>
                {k.value}
              </Typography>
              <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>
                {k.sub}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>

      {/* Frequent Issues & Cost Summary matching 16.png */}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid size={{ xs: 12, lg: 7 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>ปัญหาที่พบบ่อย</Typography>
                <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>จากข้อมูลจำลองทั้งหมด</Typography>
              </Box>
              <Box sx={{ px: 1.5, py: 0.4, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 12, fontWeight: 700 }}>
                320 ใบงาน
              </Box>
            </Stack>

            <Stack spacing={1.25}>
              {FREQUENT_ISSUES.map((item) => (
                <Stack
                  key={item.rank}
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    border: `1px solid ${MC_COLORS.cardBorder}`,
                    bgcolor: item.rank === 1 ? '#f5faf6' : '#ffffff',
                  }}
                >
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Box
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        bgcolor: MC_COLORS.greenSoft,
                        color: MC_COLORS.greenText,
                        fontWeight: 800,
                        fontSize: 12.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {item.rank}
                    </Box>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{item.title}</Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{item.category}</Typography>
                    </Box>
                  </Stack>
                  <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                    {item.count} ครั้ง
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Box>
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Box sx={{ ...mcCardSx, p: 2.5, height: '100%' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>สรุปค่าใช้จ่ายตามช่วงเวลา</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค่าอะไหล่รวม VAT และค่าใช้จ่ายเพิ่มเติม
            </Typography>

            <Grid container spacing={1.5} sx={{ mt: 1.5 }}>
              <Grid size={{ xs: 7 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', bgcolor: '#f8faf8', border: `1px solid ${MC_COLORS.cardBorder}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    12 เดือนล่าสุด
                  </Typography>
                  <Stack spacing={1.5} sx={{ mt: 1.25 }}>
                    {MONTHLY_COST_SUMMARY.map((m) => (
                      <Stack key={m.month} direction="row" justifyContent="space-between" alignItems="center">
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{m.month}</Typography>
                          <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{m.jobs} งาน</Typography>
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                          {formatBaht(m.total)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                </Box>
              </Grid>
              <Grid size={{ xs: 5 }}>
                <Box sx={{ p: 1.75, borderRadius: '12px', bgcolor: '#f8faf8', border: `1px solid ${MC_COLORS.cardBorder}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: MC_COLORS.textSecondary }}>
                    รายปี
                  </Typography>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.25 }}>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>2569</Typography>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>320 งาน</Typography>
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                      ฿142,000
                    </Typography>
                  </Stack>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </Grid>
      </Grid>

      {/* Expandable History Table matching 17.png */}
      <Box sx={{ ...mcCardSx, overflow: 'hidden' }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 2.5 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>รายการประวัติใบแจ้งซ่อม</Typography>
            <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>
              ค่าอะไหล่และค่าใช้จ่ายเพิ่มเติมแยกตามเลขใบงาน คลิกเพื่อดูรายละเอียด
            </Typography>
          </Box>
          <Box sx={{ px: 1.5, py: 0.4, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 12, fontWeight: 700 }}>
            พบ {filtered.length} รายการ
          </Box>
        </Stack>

        <Box sx={{ bgcolor: MC_COLORS.greenTableHead, px: 2.5, py: 1.25, display: { xs: 'none', md: 'grid' }, gridTemplateColumns: '1.1fr 2fr 1.1fr 0.9fr 1fr', fontWeight: 700, fontSize: 12.5 }}>
          <span>ใบงาน / วันที่แจ้ง</span>
          <span>ปัญหา / ผู้แจ้ง</span>
          <span>ประเภทงาน</span>
          <span>สถานะ</span>
          <Box sx={{ textAlign: 'right' }}>ค่าใช้จ่ายรวม</Box>
        </Box>

        <Stack divider={<Box sx={{ borderBottom: `1px solid ${MC_COLORS.cardBorder}` }} />}>
          {filtered.map((row) => {
            const isOpen = expandedId === row.id;
            const st = TICKET_STATUS_META[row.status];
            const rowTotal = row.partsCost + row.vatCost + row.extraCost;
            return (
              <Box key={row.id}>
                <Box
                  onClick={() => setExpandedId(isOpen ? null : row.id)}
                  sx={{
                    px: 2.5,
                    py: 1.75,
                    cursor: 'pointer',
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: '1.1fr 2fr 1.1fr 0.9fr 1fr' },
                    gap: 1.25,
                    alignItems: 'center',
                    bgcolor: isOpen ? '#f3f9f5' : '#ffffff',
                    '&:hover': { bgcolor: '#f7fbf8' },
                  }}
                >
                  <Box>
                    <Typography sx={{ fontWeight: 800, color: MC_COLORS.greenDark, fontSize: 14 }}>{row.id}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>{row.createdAt}</Typography>
                  </Box>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.issue}</Typography>
                    <Typography variant="caption" sx={{ color: MC_COLORS.textSecondary }}>{row.reporterName} · {row.reporterDept}</Typography>
                  </Box>
                  <Box>
                    <Box sx={{ display: 'inline-block', px: 1.25, py: 0.3, borderRadius: 99, bgcolor: MC_COLORS.greenSoft, color: MC_COLORS.greenText, fontSize: 11.5, fontWeight: 700 }}>
                      {row.category}
                    </Box>
                  </Box>
                  <Box>
                    <Box sx={{ display: 'inline-block', px: 1.25, py: 0.3, borderRadius: 99, bgcolor: st.bgColor, color: st.textColor, fontSize: 11.5, fontWeight: 700 }}>
                      {st.label}
                    </Box>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center" justifyContent={{ md: 'flex-end' }}>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography variant="caption" sx={{ color: MC_COLORS.textMuted, display: 'block', lineHeight: 1 }}>ค่าใช้จ่ายรวม</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 800, color: MC_COLORS.greenDark }}>
                        {formatBaht(rowTotal)}
                      </Typography>
                    </Box>
                    <Iconify icon={isOpen ? 'eva:arrow-ios-upward-fill' : 'eva:arrow-ios-downward-fill'} width={16} />
                  </Stack>
                </Box>

                <Collapse in={isOpen}>
                  <Box sx={{ px: 3, py: 2, bgcolor: '#f8fbf9', borderTop: `1px dashed ${MC_COLORS.greenBorder}` }}>
                    <Grid container spacing={2}>
                      <Grid size={{ xs: 6, sm: 3 }}>
                        <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>ช่างผู้รับงาน</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{row.technicianName}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 3 }}>
                        <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>ค่าอะไหล่ก่อน VAT</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatBaht(row.partsCost)}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 3 }}>
                        <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>VAT 7%</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatBaht(row.vatCost)}</Typography>
                      </Grid>
                      <Grid size={{ xs: 6, sm: 3 }}>
                        <Typography variant="caption" sx={{ color: MC_COLORS.textMuted }}>ค่าใช้จ่ายเพิ่มเติม</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{formatBaht(row.extraCost)}</Typography>
                      </Grid>
                    </Grid>
                  </Box>
                </Collapse>
              </Box>
            );
          })}
        </Stack>
      </Box>
    </McPageShell>
  );
}
