import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const subscribers = sqliteTable("subscribers", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().unique(),
  interests: text("interests").notNull().default("[]"),
  lang: text("lang").notNull().default("en"),
});

export const insertSubscriberSchema = createInsertSchema(subscribers)
  .omit({ id: true })
  .extend({
    email: z.string().trim().toLowerCase().email("Enter a valid email address, like name@example.com"),
    interests: z.string().default("[]"),
    // v1.4.185 §2.8 / B4: the site ships English only — the subscribe
    // form hardcodes lang "en" (components/site.tsx), the document
    // lang is hardcoded "en" (lib/prefs.tsx), and no language
    // switcher exists. The old hi/gu enum values were unreachable
    // dead schema; existing stored rows keep their value, new
    // inserts are en only.
    lang: z.enum(["en"]).default("en"),
  });

export type InsertSubscriber = z.infer<typeof insertSubscriberSchema>;
export type Subscriber = typeof subscribers.$inferSelect;
