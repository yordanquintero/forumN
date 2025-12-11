import { 
  type PaymentRequest, 
  type InsertPaymentRequest,
  type RegisteredUser,
  type InsertRegisteredUser,
  type PaymentTransaction,
  type InsertPaymentTransaction,
  type SystemConfig,
  type InsertSystemConfig,
  type BlockedIp,
  paymentRequests,
  registeredUsers,
  paymentTransactions,
  systemConfig,
  blockedIps
} from "@shared/schema";
import { db } from "./db";
import { eq, gte, sql } from "drizzle-orm";

export interface IStorage {
  createPaymentRequest(data: InsertPaymentRequest): Promise<PaymentRequest>;
  getPaymentRequestById(id: string): Promise<PaymentRequest | undefined>;
  listPaymentRequests(): Promise<PaymentRequest[]>;
  updatePaymentRequestResponse(id: string, response: string): Promise<PaymentRequest>;
  deletePaymentRequest(id: string): Promise<void>;
  deleteAllPaymentRequests(): Promise<void>;
  
  createRegisteredUser(data: InsertRegisteredUser): Promise<RegisteredUser>;
  getRegisteredUserByRut(rut: string): Promise<RegisteredUser | undefined>;
  listRegisteredUsers(): Promise<RegisteredUser[]>;
  deleteRegisteredUser(rut: string): Promise<void>;
  
  createPaymentTransaction(data: InsertPaymentTransaction): Promise<PaymentTransaction>;
  listPaymentTransactions(): Promise<PaymentTransaction[]>;
  getPaymentTransactionsByRut(rut: string): Promise<PaymentTransaction[]>;
  getCompletedPaymentsByRut(rut: string): Promise<PaymentTransaction[]>;
  getPendingPaymentBySessionId(sessionId: string): Promise<PaymentTransaction | undefined>;
  updatePaymentTransactionStatus(stripePaymentIntentId: string, status: string): Promise<PaymentTransaction | undefined>;
  deletePaymentTransaction(id: string): Promise<void>;
  deleteAllPaymentTransactions(): Promise<void>;
  
  createSystemConfig(data: InsertSystemConfig): Promise<SystemConfig>;
  getSystemConfig(): Promise<SystemConfig | undefined>;
  updateSystemConfig(id: string, data: Partial<InsertSystemConfig>): Promise<SystemConfig>;
  
  createBlockedIp(ip: string): Promise<BlockedIp>;
  isIpBlocked(ip: string): Promise<boolean>;
  listBlockedIps(): Promise<BlockedIp[]>;
  deleteBlockedIp(ip: string): Promise<void>;
  
  countRecentRequests(ip: string, minutes: number): Promise<number>;
}

export class DrizzleStorage implements IStorage {
  async createPaymentRequest(data: InsertPaymentRequest): Promise<PaymentRequest> {
    const [request] = await db.insert(paymentRequests).values(data).returning();
    return request;
  }

  async getPaymentRequestById(id: string): Promise<PaymentRequest | undefined> {
    const [request] = await db.select().from(paymentRequests).where(eq(paymentRequests.id, id));
    return request;
  }

  async listPaymentRequests(): Promise<PaymentRequest[]> {
    return await db.select().from(paymentRequests).orderBy(sql`${paymentRequests.timestamp} DESC`);
  }

  async updatePaymentRequestResponse(id: string, response: string): Promise<PaymentRequest> {
    const [updated] = await db
      .update(paymentRequests)
      .set({ response, status: "completed" })
      .where(eq(paymentRequests.id, id))
      .returning();
    return updated;
  }

  async deletePaymentRequest(id: string): Promise<void> {
    await db.delete(paymentRequests).where(eq(paymentRequests.id, id));
  }

  async deleteAllPaymentRequests(): Promise<void> {
    await db.delete(paymentRequests);
  }

  async createRegisteredUser(data: InsertRegisteredUser): Promise<RegisteredUser> {
    const [user] = await db.insert(registeredUsers).values(data).returning();
    return user;
  }

  async getRegisteredUserByRut(rut: string): Promise<RegisteredUser | undefined> {
    const [user] = await db.select().from(registeredUsers).where(eq(registeredUsers.rut, rut));
    return user;
  }

  async listRegisteredUsers(): Promise<RegisteredUser[]> {
    return await db.select().from(registeredUsers).orderBy(sql`${registeredUsers.createdAt} DESC`);
  }

  async deleteRegisteredUser(rut: string): Promise<void> {
    await db.delete(registeredUsers).where(eq(registeredUsers.rut, rut));
  }

  async createPaymentTransaction(data: InsertPaymentTransaction): Promise<PaymentTransaction> {
    const [transaction] = await db.insert(paymentTransactions).values(data).returning();
    return transaction;
  }

  async listPaymentTransactions(): Promise<PaymentTransaction[]> {
    return await db.select().from(paymentTransactions).orderBy(sql`${paymentTransactions.timestamp} DESC`);
  }

  async getPaymentTransactionsByRut(rut: string): Promise<PaymentTransaction[]> {
    return await db.select().from(paymentTransactions).where(eq(paymentTransactions.rut, rut));
  }

  async getCompletedPaymentsByRut(rut: string): Promise<PaymentTransaction[]> {
    return await db.select().from(paymentTransactions).where(
      sql`${paymentTransactions.rut} = ${rut} AND ${paymentTransactions.status} = 'completed'`
    );
  }

  async getPendingPaymentBySessionId(sessionId: string): Promise<PaymentTransaction | undefined> {
    const [transaction] = await db.select().from(paymentTransactions).where(
      sql`${paymentTransactions.stripePaymentIntentId} = ${sessionId} AND ${paymentTransactions.status} = 'pending'`
    );
    return transaction;
  }

  async updatePaymentTransactionStatus(stripePaymentIntentId: string, status: string): Promise<PaymentTransaction | undefined> {
    const [updated] = await db
      .update(paymentTransactions)
      .set({ status })
      .where(eq(paymentTransactions.stripePaymentIntentId, stripePaymentIntentId))
      .returning();
    return updated;
  }

  async deletePaymentTransaction(id: string): Promise<void> {
    await db.delete(paymentTransactions).where(eq(paymentTransactions.id, id));
  }

  async deleteAllPaymentTransactions(): Promise<void> {
    await db.delete(paymentTransactions);
  }

  async createSystemConfig(data: InsertSystemConfig): Promise<SystemConfig> {
    const [config] = await db.insert(systemConfig).values(data).returning();
    return config;
  }

  async getSystemConfig(): Promise<SystemConfig | undefined> {
    const [config] = await db.select().from(systemConfig).limit(1);
    return config;
  }

  async updateSystemConfig(id: string, data: Partial<InsertSystemConfig>): Promise<SystemConfig> {
    const [updated] = await db
      .update(systemConfig)
      .set(data)
      .where(eq(systemConfig.id, id))
      .returning();
    return updated;
  }

  async createBlockedIp(ip: string): Promise<BlockedIp> {
    const [blocked] = await db.insert(blockedIps).values({ ip }).returning();
    return blocked;
  }

  async isIpBlocked(ip: string): Promise<boolean> {
    const [blocked] = await db.select().from(blockedIps).where(eq(blockedIps.ip, ip));
    return !!blocked;
  }

  async listBlockedIps(): Promise<BlockedIp[]> {
    return await db.select().from(blockedIps).orderBy(sql`${blockedIps.blockedAt} DESC`);
  }

  async deleteBlockedIp(ip: string): Promise<void> {
    await db.delete(blockedIps).where(eq(blockedIps.ip, ip));
  }

  async countRecentRequests(ip: string, minutes: number): Promise<number> {
    const cutoffTime = new Date(Date.now() - minutes * 60 * 1000);
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(paymentRequests)
      .where(
        sql`${paymentRequests.ip} = ${ip} AND ${paymentRequests.timestamp} >= ${cutoffTime}`
      );
    return Number(result[0].count);
  }
}

export const storage = new DrizzleStorage();
