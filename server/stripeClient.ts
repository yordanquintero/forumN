import Stripe from 'stripe';
import { db } from './db';
import { systemConfig } from '@shared/schema';

let cachedCredentials: { publishableKey: string | null; secretKey: string } | null = null;

async function getCredentialsFromDatabase(): Promise<{ publishableKey: string | null; secretKey: string } | null> {
  try {
    const [config] = await db.select().from(systemConfig).limit(1);
    if (config?.stripeSecretKey) {
      return {
        publishableKey: config.stripePublishableKey || null,
        secretKey: config.stripeSecretKey,
      };
    }
    return null;
  } catch (error) {
    console.log('Error fetching Stripe credentials from database:', error);
    return null;
  }
}

async function fetchCredentialsFromConnector(): Promise<{ publishableKey: string | null; secretKey: string } | null> {
  const hostname = process.env.REPLIT_CONNECTORS_HOSTNAME;
  const isProduction = process.env.REPLIT_DEPLOYMENT === '1';
  const targetEnvironment = isProduction ? 'production' : 'development';
  
  if (!hostname) {
    return null;
  }
  
  const xReplitToken = process.env.REPL_IDENTITY
    ? 'repl ' + process.env.REPL_IDENTITY
    : process.env.WEB_REPL_RENEWAL
      ? 'depl ' + process.env.WEB_REPL_RENEWAL
      : null;

  if (!xReplitToken) {
    return null;
  }

  const connectorName = 'stripe';

  const url = new URL(`https://${hostname}/api/v2/connection`);
  url.searchParams.set('include_secrets', 'true');
  url.searchParams.set('connector_names', connectorName);
  url.searchParams.set('environment', targetEnvironment);

  try {
    const response = await fetch(url.toString(), {
      headers: {
        'Accept': 'application/json',
        'X_REPLIT_TOKEN': xReplitToken
      }
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const connectionSettings = data.items?.[0];

    if (!connectionSettings?.settings?.secret) {
      return null;
    }

    return {
      publishableKey: connectionSettings.settings.publishable || null,
      secretKey: connectionSettings.settings.secret,
    };
  } catch (error) {
    console.log('Error fetching from connector, will try environment variables:', error);
    return null;
  }
}

function getCredentialsFromEnv(): { publishableKey: string | null; secretKey: string } | null {
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY || null;
  const secretKey = process.env.STRIPE_SECRET_KEY;
  
  if (secretKey) {
    return { publishableKey, secretKey };
  }
  
  return null;
}

async function fetchCredentials(): Promise<{ publishableKey: string | null; secretKey: string }> {
  const dbCredentials = await getCredentialsFromDatabase();
  if (dbCredentials) {
    console.log('Credenciales de Stripe obtenidas del panel de control');
    return dbCredentials;
  }
  
  throw new Error(
    'Stripe no está configurado. Por favor, configure la clave secreta (sk_live o sk_test) desde el Panel de Control en la pestaña "Configuración".'
  );
}

export function clearStripeCache(): void {
  cachedCredentials = null;
  stripeSync = null;
}

export async function initializeStripe(): Promise<void> {
  console.log('Inicializando Stripe...');
  cachedCredentials = await fetchCredentials();
  console.log('Stripe inicializado correctamente');
}

export async function getUncachableStripeClient(): Promise<Stripe> {
  if (!cachedCredentials) {
    cachedCredentials = await fetchCredentials();
  }

  return new Stripe(cachedCredentials.secretKey, {
    apiVersion: '2025-11-17.clover',
  });
}

export async function getStripePublishableKey(): Promise<string | null> {
  if (!cachedCredentials) {
    cachedCredentials = await fetchCredentials();
  }
  
  return cachedCredentials.publishableKey;
}

export async function getStripeSecretKey(): Promise<string> {
  if (!cachedCredentials) {
    cachedCredentials = await fetchCredentials();
  }
  
  return cachedCredentials.secretKey;
}

let stripeSync: any = null;

export async function getStripeSync() {
  if (!cachedCredentials) {
    cachedCredentials = await fetchCredentials();
  }
  
  if (!stripeSync) {
    const { StripeSync } = await import('stripe-replit-sync');

    stripeSync = new StripeSync({
      poolConfig: {
        connectionString: process.env.DATABASE_URL!,
        max: 2,
      },
      stripeSecretKey: cachedCredentials.secretKey,
    });
  }
  return stripeSync;
}
