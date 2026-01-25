export interface User {
  id: number;
  firstname: string;
  lastname: string;
  created_at: string;
}

export interface Activity {
  id: number;
  user_id: number;
  activity_name: string;
  created_at: string;
}
