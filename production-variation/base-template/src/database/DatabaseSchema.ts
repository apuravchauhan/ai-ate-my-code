import { Generated } from 'kysely';

export interface ActivitiesTable {
  id: string;
  user_id: string;
  activity_name: string;
  created_at: Generated<string>;
}

export interface DatabaseSchema {
  activities: ActivitiesTable;
}
