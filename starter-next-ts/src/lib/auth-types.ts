export type McUser = {
  id: number;
  employeeCode: string;
  fullName: string;
  nickname: string | null;
  department: string | null;
  position: string | null;
  sectionId: number | null;
  sectionName: string | null;
  phone: string | null;
  mustChangePassword: boolean;
  roles: {
    reporter: boolean;
    technician: boolean;
    supervisor: boolean;
    admin: boolean;
  };
};
