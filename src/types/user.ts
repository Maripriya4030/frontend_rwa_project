export interface UserSummary {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  roleName: string;
  isActive: boolean;
}

export type UsersResult =
  | { success: true;  data: UserSummary[] }
  | { success: false; error: string };
