import type { Express } from "express";
import { type Server } from "http";
import { storage } from "./storage";
import { getUncachableStripeClient, getStripePublishableKey, clearStripeCache } from "./stripeClient";

function getClientIp(req: any): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    return typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : forwarded[0];
  }
  return req.ip || req.connection.remoteAddress || 'unknown';
}

function validateRut(rut: string): boolean {
  const cleaned = rut.replace(/[.-]/g, '');
  if (cleaned.length < 2) return false;
  
  const body = cleaned.slice(0, -1);
  const dv = cleaned.slice(-1).toUpperCase();
  
  if (!/^\d+$/.test(body)) return false;
  
  let sum = 0;
  let multiplier = 2;
  
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i]) * multiplier;
    multiplier = multiplier === 7 ? 2 : multiplier + 1;
  }
  
  const remainder = sum % 11;
  const calculatedDv = remainder === 0 ? '0' : remainder === 1 ? 'K' : String(11 - remainder);
  
  return dv === calculatedDv;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  // PUBLIC ROUTES
  
  // Submit RUT for payment request
  app.post("/api/requests", async (req, res) => {
    try {
      const { rut } = req.body;
      
      if (!rut || typeof rut !== 'string') {
        return res.status(400).json({ error: 'RUT es requerido' });
      }
      
      const clientIp = getClientIp(req);
      
      const isBlocked = await storage.isIpBlocked(clientIp);
      if (isBlocked) {
        return res.status(403).json({ 
          error: 'Tu IP ha sido bloqueada por actividad sospechosa',
          status: 'blocked'
        });
      }
      
      const recentCount = await storage.countRecentRequests(clientIp, 1);
      if (recentCount >= 3) {
        return res.status(429).json({ 
          error: 'Demasiadas solicitudes. Por favor, espera un momento.',
          status: 'rate_limited'
        });
      }
      
      const registeredUser = await storage.getRegisteredUserByRut(rut);
      if (registeredUser) {
        const completedPayments = await storage.getCompletedPaymentsByRut(rut);
        const paidAmounts = completedPayments.map(p => p.amount);
        
        let filteredResponse = registeredUser.savedResponse;
        
        // Detect format type
        const isContratosAsociadosFormat = filteredResponse.includes('Contratos Asociados') && filteredResponse.includes('Solicitud de Pago');
        
        if (paidAmounts.length > 0) {
          const lines = filteredResponse.split('\n');
          const paidAmountsCopy = [...paidAmounts];
          
          interface QuotaBlock {
            startIndex: number;
            endIndex: number;
            totalAmount: number;
          }
          
          const quotaBlocks: QuotaBlock[] = [];
          
          if (isContratosAsociadosFormat) {
            // Parse Contratos Asociados format - find Solicitud de Pago blocks
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i].trim();
              
              // Look for solicitud number (8 digit number)
              if (/^\d{6,}$/.test(line)) {
                const startIndex = i;
                // Next line should be the amount
                const nextLine = lines[i + 1]?.trim();
                if (nextLine && (nextLine.includes('$') || /^[\d.,]+$/.test(nextLine.replace(/[$.]/g, '')))) {
                  const amountStr = nextLine.replace(/\./g, '').replace(/\$/g, '').replace(/,/g, '');
                  const totalAmount = parseInt(amountStr) || 0;
                  quotaBlocks.push({ startIndex, endIndex: i + 1, totalAmount });
                }
              }
            }
          } else {
            // Traditional format with Cuota N°
            let currentBlockStart = -1;
            
            for (let i = 0; i < lines.length; i++) {
              const line = lines[i].trim();
              
              if (line.includes('Cuota N°')) {
                if (currentBlockStart !== -1) {
                  quotaBlocks[quotaBlocks.length - 1].endIndex = i - 1;
                }
                currentBlockStart = i;
                quotaBlocks.push({ startIndex: i, endIndex: -1, totalAmount: 0 });
              }
              
              if (currentBlockStart !== -1 && (line.includes('Venci') || line.includes('Vence'))) {
                const totalLine = lines[i + 3]?.trim();
                if (totalLine) {
                  const amountMatch = totalLine.match(/\$?\s*([\d.,]+)/);
                  if (amountMatch) {
                    quotaBlocks[quotaBlocks.length - 1].totalAmount = parseInt(amountMatch[1].replace(/[.,]/g, ''));
                  }
                }
              }
            }
            
            if (quotaBlocks.length > 0 && quotaBlocks[quotaBlocks.length - 1].endIndex === -1) {
              quotaBlocks[quotaBlocks.length - 1].endIndex = lines.length - 1;
            }
          }
          
          const blocksToRemove: number[] = [];
          for (let blockIdx = 0; blockIdx < quotaBlocks.length; blockIdx++) {
            const block = quotaBlocks[blockIdx];
            const paidIndex = paidAmountsCopy.indexOf(block.totalAmount);
            if (paidIndex !== -1) {
              blocksToRemove.push(blockIdx);
              paidAmountsCopy.splice(paidIndex, 1);
            }
          }
          
          const remainingLines: string[] = [];
          for (let i = 0; i < lines.length; i++) {
            let shouldInclude = true;
            for (const blockIdx of blocksToRemove) {
              const block = quotaBlocks[blockIdx];
              if (i >= block.startIndex && i <= block.endIndex) {
                shouldInclude = false;
                break;
              }
            }
            if (shouldInclude) {
              remainingLines.push(lines[i]);
            }
          }
          
          filteredResponse = remainingLines.join('\n').trim();
        }
        
        // Check if there are any quotas left - supports all formats (Traditional, Contratos Asociados, Acuerdo de Pago)
        const hasQuotas = filteredResponse.includes('Cuota N°') || 
          (filteredResponse.includes('Contratos Asociados') && /\d{6,}/.test(filteredResponse)) ||
          (filteredResponse.includes('Acuerdo de Pago') && filteredResponse.includes('Total Acuerdo'));
        
        if (!filteredResponse || filteredResponse.trim() === '' || !hasQuotas) {
          const request = await storage.createPaymentRequest({
            rut,
            ip: clientIp,
            status: 'completed',
            response: 'NO_DEBT'
          });
          
          return res.json({
            id: request.id,
            status: 'completed',
            response: 'NO_DEBT',
            message: 'No tiene cuotas pendientes por pagar hasta el momento.'
          });
        }
        
        const request = await storage.createPaymentRequest({
          rut,
          ip: clientIp,
          status: 'completed',
          response: filteredResponse
        });
        
        return res.json({
          id: request.id,
          status: 'completed',
          response: filteredResponse
        });
      }
      
      const request = await storage.createPaymentRequest({
        rut,
        ip: clientIp,
        status: 'pending'
      });
      
      return res.json({
        id: request.id,
        status: 'pending'
      });
    } catch (error) {
      console.error('Error creating request:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Get request details by ID
  app.get("/api/requests/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const request = await storage.getPaymentRequestById(id);
      
      if (!request) {
        return res.status(404).json({ error: 'Solicitud no encontrada' });
      }
      
      return res.json(request);
    } catch (error) {
      console.error('Error fetching request:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Create Stripe Checkout Session
  app.post("/api/checkout", async (req, res) => {
    try {
      const { requestId, email, amount } = req.body;
      
      if (!requestId || !email || !amount) {
        return res.status(400).json({ error: 'Faltan parámetros requeridos' });
      }
      
      const request = await storage.getPaymentRequestById(requestId);
      if (!request) {
        return res.status(404).json({ error: 'Solicitud no encontrada' });
      }
      
      if (request.status !== 'completed') {
        return res.status(400).json({ error: 'La solicitud aún no tiene respuesta' });
      }
      
      const stripe = await getUncachableStripeClient();
      
      // Generate unique confirmation token for security
      const confirmToken = crypto.randomUUID();
      
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'clp',
              product_data: {
                name: `Pago - RUT ${request.rut}`,
              },
              unit_amount: amount,
            },
            quantity: 1,
          },
        ],
        mode: 'payment',
        success_url: `${req.headers.origin}/success?session_id={CHECKOUT_SESSION_ID}&token=${confirmToken}`,
        cancel_url: `${req.headers.origin}/#/details`,
        customer_email: email,
        metadata: {
          requestId,
          rut: request.rut,
        },
      });
      
      await storage.createPaymentTransaction({
        rut: request.rut,
        amount,
        email,
        stripePaymentIntentId: session.id,
        confirmToken,
        status: 'pending'
      });
      
      return res.json({ url: session.url });
    } catch (error: any) {
      console.error('Error creating checkout session:', error.message || error);
      return res.status(500).json({ error: 'Error al crear sesión de pago' });
    }
  });
  
  // Get Stripe publishable key (optional - Checkout works without it)
  app.get("/api/config/stripe-key", async (req, res) => {
    try {
      const publishableKey = await getStripePublishableKey();
      return res.json({ publishableKey, available: true });
    } catch (error: any) {
      console.error('Error fetching Stripe key:', error.message);
      return res.json({ publishableKey: null, available: true });
    }
  });
  
  // Check Stripe availability (always available since it's mandatory)
  app.get("/api/stripe/status", async (req, res) => {
    return res.json({ available: true, error: null });
  });
  
  // ADMIN ROUTES
  
  // List all payment requests
  app.get("/api/requests", async (req, res) => {
    try {
      const requests = await storage.listPaymentRequests();
      return res.json(requests);
    } catch (error) {
      console.error('Error listing requests:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Admin responds to a request
  app.post("/api/requests/:id/response", async (req, res) => {
    try {
      const { id } = req.params;
      const { response } = req.body;
      
      if (!response || typeof response !== 'string') {
        return res.status(400).json({ error: 'Respuesta es requerida' });
      }
      
      const request = await storage.getPaymentRequestById(id);
      if (!request) {
        return res.status(404).json({ error: 'Solicitud no encontrada' });
      }
      
      const updated = await storage.updatePaymentRequestResponse(id, response);
      
      const existingUser = await storage.getRegisteredUserByRut(request.rut);
      if (!existingUser) {
        await storage.createRegisteredUser({
          rut: request.rut,
          savedResponse: response
        });
      }
      
      return res.json(updated);
    } catch (error) {
      console.error('Error updating response:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Delete a request
  app.delete("/api/requests/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const request = await storage.getPaymentRequestById(id);
      
      if (!request) {
        return res.status(404).json({ error: 'Solicitud no encontrada' });
      }
      
      await storage.deletePaymentRequest(id);
      return res.json({ success: true });
    } catch (error) {
      console.error('Error deleting request:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Delete all requests
  app.delete("/api/requests", async (req, res) => {
    try {
      await storage.deleteAllPaymentRequests();
      return res.json({ success: true });
    } catch (error) {
      console.error('Error deleting all requests:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // List registered users
  app.get("/api/registered-users", async (req, res) => {
    try {
      const users = await storage.listRegisteredUsers();
      const formatted: Record<string, string> = {};
      users.forEach(user => {
        formatted[user.rut] = user.savedResponse;
      });
      return res.json(formatted);
    } catch (error) {
      console.error('Error listing registered users:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Add registered user
  app.post("/api/registered-users", async (req, res) => {
    try {
      const { rut, savedResponse } = req.body;
      
      if (!rut || !savedResponse) {
        return res.status(400).json({ error: 'RUT y respuesta son requeridos' });
      }
      
      const user = await storage.createRegisteredUser({ rut, savedResponse });
      return res.json(user);
    } catch (error) {
      console.error('Error creating registered user:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Delete registered user
  app.delete("/api/registered-users/:rut", async (req, res) => {
    try {
      const { rut } = req.params;
      await storage.deleteRegisteredUser(rut);
      return res.json({ success: true });
    } catch (error) {
      console.error('Error deleting registered user:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Confirm payment completion (called when user returns from Stripe)
  // Uses unique confirmation token for security instead of Stripe API verification
  // This allows using different Stripe keys throughout the day
  app.post("/api/payments/confirm/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { token } = req.body;
      
      if (!token) {
        return res.status(400).json({ error: 'Token de confirmación requerido' });
      }
      
      const pendingTransaction = await storage.getPendingPaymentBySessionId(sessionId);
      
      if (!pendingTransaction) {
        // Transaction might already be confirmed by webhook
        return res.json({ success: true, message: 'Transacción ya procesada' });
      }
      
      // Validate the confirmation token
      if (pendingTransaction.confirmToken !== token) {
        return res.status(403).json({ error: 'Token de confirmación inválido' });
      }
      
      // Mark as completed - token validated, payment confirmed
      const updated = await storage.updatePaymentTransactionStatus(sessionId, 'completed');
      
      return res.json({ success: true, payment: updated });
    } catch (error: any) {
      console.error('Error confirming payment:', error.message || error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // List payment transactions
  app.get("/api/payments", async (req, res) => {
    try {
      const payments = await storage.listPaymentTransactions();
      return res.json(payments);
    } catch (error) {
      console.error('Error listing payments:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Delete a payment transaction
  app.delete("/api/payments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deletePaymentTransaction(id);
      return res.json({ success: true });
    } catch (error) {
      console.error('Error deleting payment:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Delete all payment transactions
  app.delete("/api/payments", async (req, res) => {
    try {
      await storage.deleteAllPaymentTransactions();
      return res.json({ success: true });
    } catch (error) {
      console.error('Error deleting all payments:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Get system config
  app.get("/api/config", async (req, res) => {
    try {
      const config = await storage.getSystemConfig();
      return res.json(config || { stripePublishableKey: null, stripeSecretKey: null });
    } catch (error) {
      console.error('Error fetching config:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Save system config
  app.post("/api/config", async (req, res) => {
    try {
      const { stripePublishableKey, stripeSecretKey } = req.body;
      
      const existingConfig = await storage.getSystemConfig();
      
      const updateData: { stripePublishableKey?: string; stripeSecretKey?: string } = {};
      if (stripePublishableKey !== undefined) updateData.stripePublishableKey = stripePublishableKey;
      if (stripeSecretKey !== undefined) updateData.stripeSecretKey = stripeSecretKey;
      
      let result;
      if (existingConfig) {
        result = await storage.updateSystemConfig(existingConfig.id, updateData);
      } else {
        result = await storage.createSystemConfig(updateData);
      }
      
      clearStripeCache();
      
      return res.json(result);
    } catch (error) {
      console.error('Error saving config:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // List blocked IPs
  app.get("/api/blocked-ips", async (req, res) => {
    try {
      const blockedIps = await storage.listBlockedIps();
      return res.json(blockedIps.map(b => b.ip));
    } catch (error) {
      console.error('Error listing blocked IPs:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Block an IP
  app.post("/api/blocked-ips", async (req, res) => {
    try {
      const { ip } = req.body;
      
      if (!ip || typeof ip !== 'string') {
        return res.status(400).json({ error: 'IP es requerida' });
      }
      
      const blocked = await storage.createBlockedIp(ip);
      return res.json(blocked);
    } catch (error) {
      console.error('Error blocking IP:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });
  
  // Unblock an IP
  app.delete("/api/blocked-ips/:ip", async (req, res) => {
    try {
      const { ip } = req.params;
      await storage.deleteBlockedIp(ip);
      return res.json({ success: true });
    } catch (error) {
      console.error('Error unblocking IP:', error);
      return res.status(500).json({ error: 'Error interno del servidor' });
    }
  });

  return httpServer;
}
