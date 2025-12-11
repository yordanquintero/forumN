import { getStripeSync } from './stripeClient';
import { storage } from './storage';
import Stripe from 'stripe';

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string, uuid: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'Received type: ' + typeof payload + '. ' +
        'This usually means express.json() parsed the body before reaching this handler. ' +
        'FIX: Ensure webhook route is registered BEFORE app.use(express.json()).'
      );
    }

    const sync = await getStripeSync();
    
    // First, let stripe-replit-sync verify the signature and process the webhook
    // This will throw if signature verification fails
    await sync.processWebhook(payload, signature, uuid);
    
    // After successful verification, handle checkout.session.completed for our custom logic
    try {
      const event = JSON.parse(payload.toString()) as Stripe.Event;
      
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object as Stripe.Checkout.Session;
        
        // Update transaction status to completed
        const updated = await storage.updatePaymentTransactionStatus(session.id, 'completed');
        if (updated) {
          console.log(`Payment completed for session ${session.id}, RUT: ${session.metadata?.rut}`);
        } else {
          console.log(`No pending transaction found for session ${session.id}`);
        }
      }
    } catch (parseError) {
      console.error('Error handling checkout.session.completed:', parseError);
    }
  }
}
