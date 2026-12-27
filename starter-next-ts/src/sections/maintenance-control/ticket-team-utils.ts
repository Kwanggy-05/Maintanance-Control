const maskText = (value: string, visible: number) => {
  const chars = Array.from(value.trim());
  if (chars.length <= visible) return chars.join('');
  return `${chars.slice(0, visible).join('')}${'*'.repeat(chars.length - visible)}`;
};

export function maskPersonName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '-';
  if (parts.length === 1) return maskText(parts[0], 2);
  const [firstName, ...rest] = parts;
  const surname = rest.join(' ');
  const chars = Array.from(surname);
  const maskedSurname =
    chars.length <= 1 ? `${chars[0] ?? ''}***` : `${chars[0]}${'*'.repeat(chars.length - 1)}`;
  return `${firstName} ${maskedSurname}`;
}

export function maskEmployeeCode(employeeCode: string) {
  const code = employeeCode.trim();
  if (!code) return '';
  return maskText(code, 3);
}

export function parseWorkingWith(value: string | null | undefined) {
  if (!value) return [];
  const seen = new Set<string>();
  return value
    .split(',')
    .map((name) => name.trim())
    .filter((name) => {
      if (!name || seen.has(name)) return false;
      seen.add(name);
      return true;
    });
}

export function serializeWorkingWith(names: string[]) {
  return parseWorkingWith(names.join(',')).join(', ');
}

export function memberInitial(fullName: string, nickname?: string) {
  const source = fullName.trim() || nickname?.trim() || '';
  return source ? Array.from(source)[0] : '?';
}

export function filterTeamMembers<
  T extends {
    employeeCode: string;
    fullName: string;
    nickname: string;
    department: string;
    position: string;
    section?: string;
  },
>(members: T[], query: string): T[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return members;
  return members.filter((member) =>
    [
      member.employeeCode,
      member.fullName,
      member.nickname,
      member.department,
      member.position,
      member.section ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(needle)
  );
}
