import type { Stage } from "./stages";

export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";

export interface Organization {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface Contact {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number;
  status: ContactStatus;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface Deal {
  id: number;
  name: string;
  organization_id: number;
  primary_contact_id: number;
  stage: Stage;
  value: number; // cents
  probability: number; // 0–100
  probability_is_manual: boolean;
  close_date: string | null;
  board_position: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface Activity {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  happened_at: string;
  follow_up_date: string | null;
  follow_up_done: boolean;
  related_name?: string | null;
  created_at: string;
  updated_at: string;
  created_by?: string | null;
  updated_by?: string | null;
}

export interface Blocker {
  type: string;
  count: number;
}

export interface MonthBucket {
  year: number;
  month: number;
  label: string;
  deals_won: number;
  revenue_won: number;
}

export interface FunnelStage {
  stage: Stage;
  value: number;
}

export interface Dashboard {
  today: string;
  months: MonthBucket[];
  open_pipeline_value: number;
  expected_revenue: number;
  open_deal_count: number;
  funnel: FunnelStage[];
  recent_activity: Activity[];
  follow_ups: {
    overdue: Activity[];
    upcoming: Activity[];
    overdue_count: number;
    upcoming_count: number;
  };
}

export type SearchResultKind = "organization" | "contact" | "deal";

export interface SearchResult {
  id: number;
  kind: SearchResultKind;
  name: string;
}

export interface SearchResults {
  organizations: SearchResult[];
  contacts: SearchResult[];
  deals: SearchResult[];
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface ContactDetail extends Contact {
  organization: Organization | null;
  deals: Deal[];
  timeline: Activity[];
}

export interface DealDetail extends Deal {
  organization: Organization | null;
  primary_contact: Contact | null;
  timeline: Activity[];
}
