import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const paymentRequests = pgTable("payment_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rut: text("rut").notNull(),
  ip: text("ip").notNull(),
  status: text("status").notNull().default("pending"),
  response: text("response"),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
});

export const insertPaymentRequestSchema = createInsertSchema(paymentRequests).omit({
  id: true,
  timestamp: true,
});

export type InsertPaymentRequest = z.infer<typeof insertPaymentRequestSchema>;
export type PaymentRequest = typeof paymentRequests.$inferSelect;

export const registeredUsers = pgTable("registered_users", {
  rut: text("rut").primaryKey(),
  savedResponse: text("saved_response").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRegisteredUserSchema = createInsertSchema(registeredUsers).omit({
  createdAt: true,
});

export type InsertRegisteredUser = z.infer<typeof insertRegisteredUserSchema>;
export type RegisteredUser = typeof registeredUsers.$inferSelect;

export const paymentTransactions = pgTable("payment_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  rut: text("rut").notNull(),
  amount: integer("amount").notNull(),
  email: text("email").notNull(),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  confirmToken: text("confirm_token"),
  timestamp: timestamp("timestamp").notNull().defaultNow(),
  status: text("status").notNull().default("pending"),
});

export const insertPaymentTransactionSchema = createInsertSchema(paymentTransactions).omit({
  id: true,
  timestamp: true,
});

export type InsertPaymentTransaction = z.infer<typeof insertPaymentTransactionSchema>;
export type PaymentTransaction = typeof paymentTransactions.$inferSelect;

export const systemConfig = pgTable("system_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  stripePublishableKey: text("stripe_publishable_key"),
  stripeSecretKey: text("stripe_secret_key"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSystemConfigSchema = createInsertSchema(systemConfig).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSystemConfig = z.infer<typeof insertSystemConfigSchema>;
export type SystemConfig = typeof systemConfig.$inferSelect;

export const blockedIps = pgTable("blocked_ips", {
  ip: text("ip").primaryKey(),
  blockedAt: timestamp("blocked_at").notNull().defaultNow(),
});

export const insertBlockedIpSchema = createInsertSchema(blockedIps).omit({
  blockedAt: true,
});

export type InsertBlockedIp = z.infer<typeof insertBlockedIpSchema>;
export type BlockedIp = typeof blockedIps.$inferSelect;
