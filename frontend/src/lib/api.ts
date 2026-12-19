import type {
  Activity,
  Blocker,
  Contact,
  ContactDetail,
  Dashboard,
  Deal,
  DealDetail,
  Organization,
  OrganizationDetail,
} from "./types";

export class ApiError extends Error {
  status: number;
  blockers?: Blocker[];
  constructor(status: number, message: string, blockers?: Blocker[]) {
    super(message);
    this.status = status;
    this.blockers = blockers;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (res.status === 204) {
    return undefined as T;
  }
  let body: unknown = null;
  const text = await res.text();
  if (text) {
    body = JSON.parse(text);
  }
  if (!res.ok) {
    const b = body as { error?: string; blockers?: Blocker[]; detail?: unknown };
    if (res.status === 409 && b?.error === "has_linked_records") {
      throw new ApiError(409, "has_linked_records", b.blockers);
    }
    const msg =
      typeof b?.detail === "string" ? b.detail : `Request failed (${res.status})`;
    throw new ApiError(res.status, msg);
  }
  return body as T;
}

function qs(params: Record<string, string | undefined>): string {
  const entries = Object.entries(params).filter(([, v]) => v);
  if (entries.length === 0) return "";
  return "?" + new URLSearchParams(entries as [string, string][]).toString();
}

export const api = {
  // Meta
  stages: () =>
    request<
      { stage: string; default_probability: number; is_open: boolean }[]
    >("/meta/stages"),
  dashboard: () => request<Dashboard>("/dashboard"),

  // Organizations
  organizations: (search?: string) =>
    request<Organization[]>(`/organizations${qs({ search })}`),
  organization: (id: number) =>
    request<OrganizationDetail>(`/organizations/${id}`),
  createOrganization: (data: Partial<Organization>) =>
    request<Organization>("/organizations", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateOrganization: (id: number, data: Partial<Organization>) =>
    request<Organization>(`/organizations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteOrganization: (id: number) =>
    request<void>(`/organizations/${id}`, { method: "DELETE" }),

  // Contacts
  contacts: (opts?: { search?: string; status?: string }) =>
    request<Contact[]>(`/contacts${qs({ ...opts })}`),
  contact: (id: number) => request<ContactDetail>(`/contacts/${id}`),
  createContact: (data: Partial<Contact>) =>
    request<Contact>("/contacts", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateContact: (id: number, data: Partial<Contact>) =>
    request<Contact>(`/contacts/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteContact: (id: number) =>
    request<void>(`/contacts/${id}`, { method: "DELETE" }),

  // Deals
  deals: (opts?: { search?: string; stage?: string }) =>
    request<Deal[]>(`/deals${qs({ ...opts })}`),
  deal: (id: number) => request<DealDetail>(`/deals/${id}`),
  createDeal: (data: Partial<Deal>) =>
    request<Deal>("/deals", { method: "POST", body: JSON.stringify(data) }),
  updateDeal: (id: number, data: Partial<Deal>) =>
    request<Deal>(`/deals/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteDeal: (id: number) =>
    request<void>(`/deals/${id}`, { method: "DELETE" }),

  // Activities
  activities: () => request<Activity[]>("/activities"),
  createActivity: (data: Partial<Activity>) =>
    request<Activity>("/activities", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updateActivity: (id: number, data: Partial<Activity>) =>
    request<Activity>(`/activities/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  deleteActivity: (id: number) =>
    request<void>(`/activities/${id}`, { method: "DELETE" }),
};
