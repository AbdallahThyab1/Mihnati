// Client-side write contracts. Validate against generated local Supabase types before release.
type Schedule = { target: string; day: string; hour: string; details: string; address: string };
type Item = {
  name: string;
  phone: string;
  specialty: string;
  description: string;
  city: string;
  area: string;
  working_hours: string;
  price_value: string;
  radius_km: string | null;
  category: string;
  business: boolean;
  latitude: number;
  longitude: number;
  slots: string[];
  id?: string;
};
export type Writes = {
  schedule: Schedule & { existing: string | null };
  request_service: Schedule & { service: string };
  rate: { target: string; stars: number; body: string };
  decide_booking: { target: string; decision: string };
  review_photo: { target: string; approve: boolean };
  save_catalog: { target: string; items: { title: string; price_range: string | null }[] };
  write_listing: { item: Item; submit: boolean };
  moderate: { target: string; decision: string };
  set_suspension: { target: string; blocked: boolean };
};
export type Result<K> = K extends 'schedule' | 'request_service' | 'write_listing' ? string : void;
