export type Point = { lat: number; lng: number; ele?: number | null; t?: number | null };

export type Visibility = 'public' | 'followers' | 'private';
export type Difficulty = 'facil' | 'moderada' | 'dificil' | 'muy_dificil';

export type Profile = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
};

export type Route = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  kind: 'recorded' | 'planned';
  difficulty: Difficulty | null;
  visibility: Visibility;
  distance_m: number;
  elevation_gain_m: number;
  duration_s: number;
  start_lat: number | null;
  start_lng: number | null;
  track?: Point[];
  created_at: string;
  profiles?: Pick<Profile, 'username' | 'display_name' | 'avatar_url'> | null;
};

export const ROUTE_LIST_COLUMNS =
  'id, owner_id, title, description, kind, difficulty, visibility, distance_m, elevation_gain_m, duration_s, start_lat, start_lng, created_at, profiles!owner_id(username, display_name, avatar_url)';
