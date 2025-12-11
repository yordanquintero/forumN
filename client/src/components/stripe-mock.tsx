import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CreditCard, Lock, CheckCircle2, Loader2 } from "lucide-react";

interface StripeMockProps {
  isOpen: boolean;
  onClose: () => void;
  amount: number;
  onSuccess: (details: { email: string }) => void;
}

export function StripeMock({ isOpen, onClose, amount, onSuccess }: StripeMockProps) {
  const [step, setStep] = useState<'form' | 'processing' | 'success'>('form');
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');

  // Reset state when opening
  useEffect(() => {
    if (isOpen) {
      setStep('form');
      setCardNumber('');
      setExpiry('');
      setCvc('');
    }
  }, [isOpen]);

  const handlePay = (e: React.FormEvent) => {
    e.preventDefault();
    setStep('processing');
    
    // Simulate API delay
    setTimeout(() => {
      setStep('success');
      // Close automatically after success
      setTimeout(() => {
        onSuccess({ email: 
          (e.target as any).querySelector('input[type="email"]').value 
        });
        onClose();
      }, 2000);
    }, 2000);
  };

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[425px] p-0 overflow-hidden gap-0">
        
        {step === 'form' && (
          <div className="bg-white">
            <div className="p-6 border-b border-gray-100">
               <div className="flex justify-between items-center mb-1">
                 <h3 className="font-semibold text-gray-900">Pagar con tarjeta</h3>
                 <span className="font-bold text-[#409bd6]">{formatMoney(amount)}</span>
               </div>
               <p className="text-xs text-gray-500 flex items-center gap-1">
                 <Lock className="w-3 h-3" /> Pago seguro encriptado
               </p>
            </div>

            <form onSubmit={handlePay} className="p-6 space-y-4">
               <div className="space-y-2">
                 <Label className="text-xs font-medium text-gray-700">Correo electrónico</Label>
                 <Input type="email" placeholder="ejemplo@correo.com" required className="h-9" />
               </div>

               <div className="space-y-2">
                 <Label className="text-xs font-medium text-gray-700">Información de la tarjeta</Label>
                 <div className="border border-gray-300 rounded-md overflow-hidden shadow-sm focus-within:ring-1 focus-within:ring-[#409bd6] focus-within:border-[#409bd6]">
                    <div className="relative">
                       <CreditCard className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                       <input 
                         type="text" 
                         placeholder="Número de tarjeta" 
                         className="w-full pl-9 pr-3 py-2 text-sm outline-none border-b border-gray-200"
                         value={cardNumber}
                         onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
                         required
                       />
                    </div>
                    <div className="flex divide-x divide-gray-200">
                       <input 
                         type="text" 
                         placeholder="MM / AA" 
                         className="w-1/2 px-3 py-2 text-sm outline-none"
                         value={expiry}
                         onChange={(e) => setExpiry(e.target.value)}
                         required
                       />
                       <input 
                         type="text" 
                         placeholder="CVC" 
                         className="w-1/2 px-3 py-2 text-sm outline-none"
                         value={cvc}
                         onChange={(e) => setCvc(e.target.value.slice(0, 3))}
                         required
                       />
                    </div>
                 </div>
               </div>

               <div className="space-y-2">
                 <Label className="text-xs font-medium text-gray-700">Nombre del titular</Label>
                 <Input type="text" placeholder="Nombre completo" required className="h-9" />
               </div>

               <Button className="w-full bg-[#005eb8] hover:bg-[#004a94] mt-4 font-medium">
                 Pagar {formatMoney(amount)}
               </Button>
               
               <div className="flex justify-center gap-2 mt-4 opacity-50">
                  <div className="h-4 w-8 bg-gray-200 rounded"></div>
                  <div className="h-4 w-8 bg-gray-200 rounded"></div>
                  <div className="h-4 w-8 bg-gray-200 rounded"></div>
               </div>
            </form>
          </div>
        )}

        {step === 'processing' && (
          <div className="h-[400px] flex flex-col items-center justify-center p-6 text-center">
             <Loader2 className="w-12 h-12 text-[#409bd6] animate-spin mb-4" />
             <h3 className="font-semibold text-gray-900 mb-1">Procesando pago...</h3>
             <p className="text-sm text-gray-500">Por favor no cierres esta ventana</p>
          </div>
        )}

        {step === 'success' && (
          <div className="h-[400px] flex flex-col items-center justify-center p-6 text-center bg-green-50">
             <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
                <CheckCircle2 className="w-10 h-10 text-green-600" />
             </div>
             <h3 className="text-xl font-bold text-gray-900 mb-2">¡Pago Exitoso!</h3>
             <p className="text-gray-600 mb-8 max-w-[200px]">
               Tu comprobante ha sido enviado a tu correo.
             </p>
          </div>
        )}

      </DialogContent>
    </Dialog>
  );
}
