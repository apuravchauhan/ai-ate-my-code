import { Generated } from 'kysely';

export interface UsersTable {
  id: Generated<number>;
  firstname: string;
  lastname: string;
  created_at: Generated<string>;
}

export interface ActivitiesTable {
  id: Generated<number>;
  user_id: number;
  activity_name: string;
  created_at: Generated<string>;
}

export interface DatabaseSchema {
  users: UsersTable;
  activities: ActivitiesTable;
}
