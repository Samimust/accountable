import { z } from "zod";
import { STAGES } from "./stages";

export const organizationSchema = z.object({
  name: z.string().min(1, "Name is required"),
  website: z.string().optional(),
  industry: z.string().optional(),
  notes: z.string().optional(),
});
export type OrganizationForm = z.infer<typeof organizationSchema>;

export const contactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Enter a valid email").optional().or(z.literal("")),
  phone: z.string().optional(),
  job_title: z.string().optional(),
  organization_id: z.coerce.number().int().positive("Pick an organization"),
  status: z.enum(["lead", "qualified", "customer"]),
});
export type ContactForm = z.infer<typeof contactSchema>;

export const dealSchema = z.object({
  name: z.string().min(1, "Name is required"),
  organization_id: z.coerce.number().int().positive("Pick an organization"),
  primary_contact_id: z.coerce.number().int().positive("Pick a contact"),
  stage: z.enum(STAGES),
  // Dollars in the form; converted to cents before sending.
  value_dollars: z.coerce.number().min(0, "Value can't be negative"),
  probability: z.coerce.number().int().min(0).max(100),
  probability_is_manual: z.boolean().optional(),
  close_date: z.string().optional().or(z.literal("")),
});
export type DealForm = z.infer<typeof dealSchema>;

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"]),
  description: z.string().min(1, "Describe what happened"),
  happened_at: z.string().min(1, "When did it happen?"),
  follow_up_date: z.string().optional().or(z.literal("")),
});
export type ActivityForm = z.infer<typeof activitySchema>;
