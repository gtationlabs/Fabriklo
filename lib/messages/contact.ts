import { z } from "zod";

/** Shop contact form, checked again by the contact_messages table constraints. */
export const contactSchema = z.object({
  name: z.string().trim().min(1, "Tell us your name").max(80),
  email: z.email("Enter a valid email address").max(200),
  phone: z.union([z.literal(""), z.string().trim().regex(/^\+?[0-9 -]{6,20}$/, "Enter a phone number with digits only")]),
  subject: z.string().trim().min(1, "Add a subject").max(120),
  body: z.string().trim().min(10, "Write a few more words so we can help").max(2000, "Keep the message under 2000 characters"),
  order_number: z.union([z.literal(""), z.string().trim().toUpperCase().regex(/^[A-Z]{2,4}-[0-9]{1,10}$/, "Order numbers look like FBK-100023")]),
});

export const MESSAGE_STATUS_LABELS = { new: "New", open: "In progress", closed: "Done" } as const;
export type MessageStatus = keyof typeof MESSAGE_STATUS_LABELS;
