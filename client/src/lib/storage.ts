import { useState, useEffect } from 'react';

export interface PaymentRequest {
  id: string;
  rut: string;
  ip: string;
  status: 'pending' | 'completed' | 'blocked';
  response?: string;
  timestamp: number;
}

export interface PaymentTransaction {
  id: string;
  rut: string;
  amount: number;
  email: string;
  timestamp: number;
  status: 'completed';
  stripePaymentIntentId?: string;
}

export interface SystemConfig {
  stripePublicKey: string;
  stripeSecretKey: string;
}

// API base URL (empty string uses same origin)
const API_BASE = '';

// Session storage key for current request ID
const CURRENT_REQUEST_KEY = 'pago_express_request_id';

export const setCurrentRequestId = (id: string) => {
  sessionStorage.setItem(CURRENT_REQUEST_KEY, id);
};

export const getCurrentRequestId = (): string | null => {
  return sessionStorage.getItem(CURRENT_REQUEST_KEY);
};

export const clearCurrentRequestId = () => {
  sessionStorage.removeItem(CURRENT_REQUEST_KEY);
};

export const storage = {
  getRequests: async (): Promise<PaymentRequest[]> => {
    try {
      const response = await fetch(`${API_BASE}/api/requests`);
      if (!response.ok) return [];
      return await response.json();
    } catch (e) {
      console.error('Failed to fetch requests:', e);
      return [];
    }
  },

  getBlockedIps: async (): Promise<string[]> => {
    try {
      const response = await fetch(`${API_BASE}/api/blocked-ips`);
      if (!response.ok) return [];
      return await response.json();
    } catch (e) {
      console.error('Failed to fetch blocked IPs:', e);
      return [];
    }
  },

  getPayments: async (): Promise<PaymentTransaction[]> => {
    try {
      const response = await fetch(`${API_BASE}/api/payments`);
      if (!response.ok) return [];
      return await response.json();
    } catch (e) {
      console.error('Failed to fetch payments:', e);
      return [];
    }
  },

  getRegisteredUsers: async (): Promise<Record<string, string>> => {
    try {
      const response = await fetch(`${API_BASE}/api/registered-users`);
      if (!response.ok) return {};
      return await response.json();
    } catch (e) {
      console.error('Failed to fetch registered users:', e);
      return {};
    }
  },

  getConfig: async (): Promise<SystemConfig> => {
    try {
      const response = await fetch(`${API_BASE}/api/config`);
      if (!response.ok) return { stripePublicKey: '', stripeSecretKey: '' };
      const data = await response.json();
      return { 
        stripePublicKey: data.stripePublishableKey || '',
        stripeSecretKey: data.stripeSecretKey || ''
      };
    } catch (e) {
      console.error('Failed to fetch config:', e);
      return { stripePublicKey: '', stripeSecretKey: '' };
    }
  },

  saveConfig: async (config: SystemConfig): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          stripePublishableKey: config.stripePublicKey,
          stripeSecretKey: config.stripeSecretKey
        }),
      });
    } catch (e) {
      console.error('Failed to save config:', e);
      throw e;
    }
  },

  blockIp: async (ip: string): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/blocked-ips`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip }),
      });
    } catch (e) {
      console.error('Failed to block IP:', e);
      throw e;
    }
  },

  unblockIp: async (ip: string): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/blocked-ips/${encodeURIComponent(ip)}`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.error('Failed to unblock IP:', e);
      throw e;
    }
  },

  addRequest: async (rut: string): Promise<PaymentRequest> => {
    try {
      const response = await fetch(`${API_BASE}/api/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rut }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create request');
      }
      
      return await response.json();
    } catch (e) {
      console.error('Failed to add request:', e);
      throw e;
    }
  },

  getRequest: async (id: string): Promise<PaymentRequest | null> => {
    try {
      const response = await fetch(`${API_BASE}/api/requests/${id}`);
      if (!response.ok) return null;
      return await response.json();
    } catch (e) {
      console.error('Failed to fetch request:', e);
      return null;
    }
  },

  updateResponse: async (id: string, response: string): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/requests/${id}/response`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ response }),
      });
    } catch (e) {
      console.error('Failed to update response:', e);
      throw e;
    }
  },

  deleteRequest: async (id: string): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/requests/${id}`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.error('Failed to delete request:', e);
      throw e;
    }
  },

  deleteRegisteredUser: async (rut: string): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/registered-users/${encodeURIComponent(rut)}`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.error('Failed to delete registered user:', e);
      throw e;
    }
  },

  clearAllRequests: async (): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/requests`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.error('Failed to clear all requests:', e);
      throw e;
    }
  },

  deletePayment: async (id: string): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/payments/${id}`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.error('Failed to delete payment:', e);
      throw e;
    }
  },

  clearAllPayments: async (): Promise<void> => {
    try {
      await fetch(`${API_BASE}/api/payments`, {
        method: 'DELETE',
      });
    } catch (e) {
      console.error('Failed to clear all payments:', e);
      throw e;
    }
  },

  confirmPayment: async (sessionId: string, token: string): Promise<boolean> => {
    try {
      const response = await fetch(`${API_BASE}/api/payments/confirm/${encodeURIComponent(sessionId)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ token }),
      });
      return response.ok;
    } catch (e) {
      console.error('Failed to confirm payment:', e);
      return false;
    }
  },
};

export function useRequests() {
  const [requests, setRequests] = useState<PaymentRequest[]>([]);
  const [blockedIps, setBlockedIps] = useState<string[]>([]);
  const [registeredUsers, setRegisteredUsers] = useState<Record<string, string>>({});
  const [payments, setPayments] = useState<PaymentTransaction[]>([]);

  const load = async () => {
    const [reqData, ipsData, usersData, paymentsData] = await Promise.all([
      storage.getRequests(),
      storage.getBlockedIps(),
      storage.getRegisteredUsers(),
      storage.getPayments(),
    ]);
    
    setRequests(reqData);
    setBlockedIps(ipsData);
    setRegisteredUsers(usersData);
    setPayments(paymentsData);
  };

  useEffect(() => {
    load();
    
    // Poll for updates every 2 seconds
    const interval = setInterval(load, 2000);
    
    return () => clearInterval(interval);
  }, []);

  return { requests, blockedIps, registeredUsers, payments };
}
