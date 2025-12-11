import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreditCard, Lock, Loader2 } from "lucide-react";

interface StripeCheckoutProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  requestId: string;
}

export function StripeCheckout({ isOpen, onClose, amount, requestId }: StripeCheckoutProps) {
  const [email, setEmail] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState('');

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsProcessing(true);

    try {
      const response = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, amount, email }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Error al procesar el pago');
      }

      const { url } = await response.json();
      
      window.location.href = url;
    } catch (err) {
      console.error('Checkout error:', err);
      setError(err instanceof Error ? err.message : 'Error al procesar el pago');
      setIsProcessing(false);
    }
  };

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && !isProcessing && onClose()}>
      <DialogContent className="sm:max-w-[425px] p-0 overflow-hidden gap-0">
        <div className="bg-white">
          <div className="p-6 border-b border-gray-100">
            <div className="flex justify-between items-center mb-1">
              <h3 className="font-semibold text-gray-900">Pagar con tarjeta</h3>
              <span className="font-bold text-[#409bd6]">{formatMoney(amount)}</span>
            </div>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <Lock className="w-3 h-3" /> Pago seguro procesado por Stripe
            </p>
          </div>

          <form onSubmit={handleCheckout} className="p-6 space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-gray-700">Correo electrónico</Label>
              <Input 
                type="email" 
                placeholder="ejemplo@correo.com" 
                required 
                className="h-9"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isProcessing}
                data-testid="input-email"
              />
              <p className="text-xs text-gray-500">
                Recibirás el comprobante de pago en este correo.
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-600">
                {error}
              </div>
            )}

            <Button 
              className="w-full bg-[#005eb8] hover:bg-[#004a94] mt-4 font-medium"
              disabled={isProcessing || !email}
              data-testid="button-checkout"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Redirigiendo a pago...
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4 mr-2" />
                  Continuar al pago {formatMoney(amount)}
                </>
              )}
            </Button>

            <p className="text-xs text-gray-400 text-center">
              Serás redirigido a la página segura de pago de Stripe
            </p>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
