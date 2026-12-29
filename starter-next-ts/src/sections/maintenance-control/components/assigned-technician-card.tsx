'use client';

import type { RepairTicket, MemberAccount } from '../mock-data';

import { useState, useEffect } from 'react';

import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Link from '@mui/material/Link';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { MC_COLORS } from '../theme';
import { fetchMembers } from '../api-client';
import { memberInitial, maskEmployeeCode } from '../ticket-team-utils';

// ----------------------------------------------------------------------

/** Who took the ticket. Replaces the assignment form once a technician has the job. */
export function AssignedTechnicianCard({ ticket }: { ticket: RepairTicket }) {
  const { technicianId } = ticket;
  const [member, setMember] = useState<MemberAccount | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setMember(null);
    if (!technicianId) return () => {};
    setLoading(true);
    fetchMembers()
      .then((list) => {
        if (cancelled) return;
        setMember(list.find((item) => String(item.id) === String(technicianId)) ?? null);
      })
      // The ticket itself still has the name and phone, so the card stays useful without this.
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [technicianId]);

  const name = ticket.technicianName;
  const phone = ticket.technicianPhone || member?.phone;
  const role = [member?.position, member?.department].filter(Boolean).join(' · ');
  const fromMember = (value: string | undefined) => value || (loading ? 'กำลังโหลด...' : '-');

  const details = [
    {
      label: 'รหัสพนักงาน',
      value: fromMember(member ? maskEmployeeCode(member.employeeCode) : undefined),
    },
    { label: 'ส่วนงาน', value: fromMember(member?.section) },
    {
      label: 'เบอร์โทร',
      value: phone ? (
        <Link href={`tel:${phone}`} underline="hover" sx={{ color: MC_COLORS.greenText }}>
          {phone}
        </Link>
      ) : (
        fromMember(undefined)
      ),
    },
    { label: 'รับงานเมื่อ', value: ticket.acceptedAt || '-' },
    { label: 'ความเร่งด่วน', value: ticket.urgency ?? 'ปกติ' },
  ];

  return (
    <Box
      sx={{
        p: { xs: 2.25, md: 2.75 },
        borderRadius: '16px',
        bgcolor: MC_COLORS.surfaceTint,
        border: `1px solid ${MC_COLORS.cardBorder}`,
      }}
    >
      <Typography sx={{ fontSize: 13.5, fontWeight: 700, color: MC_COLORS.greenText }}>
        ช่างผู้รับผิดชอบงานนี้
      </Typography>

      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 1.25, mb: 2 }}>
        <Box
          sx={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            bgcolor: MC_COLORS.greenPrimary,
            color: '#ffffff',
            display: 'grid',
            placeItems: 'center',
            fontSize: 18,
            fontWeight: 800,
            flexShrink: 0,
          }}
        >
          {memberInitial(name, member?.nickname)}
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography
            sx={{
              fontSize: 18,
              fontWeight: 700,
              lineHeight: 1.35,
              color: MC_COLORS.textPrimary,
              overflowWrap: 'anywhere',
            }}
          >
            {name}
            {member?.nickname ? ` (${member.nickname})` : ''}
          </Typography>
          {role && (
            <Typography sx={{ fontSize: 13, color: MC_COLORS.textSecondary, mt: 0.25 }}>
              {role}
            </Typography>
          )}
        </Box>
      </Stack>

      <Grid container spacing={1.75}>
        {details.map((item) => (
          <Grid key={item.label} size={{ xs: 6, sm: 4 }}>
            <Typography
              sx={{ fontSize: 12.5, fontWeight: 600, color: MC_COLORS.textSecondary, mb: 0.4 }}
            >
              {item.label}
            </Typography>
            <Typography
              component="div"
              sx={{
                fontSize: 14.5,
                fontWeight: 700,
                color: MC_COLORS.textPrimary,
                overflowWrap: 'anywhere',
              }}
            >
              {item.value}
            </Typography>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}
