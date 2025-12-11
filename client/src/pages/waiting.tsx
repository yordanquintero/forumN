import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { storage, PaymentRequest, getCurrentRequestId, setCurrentRequestId } from "@/lib/storage";

export default function Waiting() {
  const [, setLocation] = useLocation();
  const [currentRequest, setCurrentRequest] = useState<PaymentRequest | null>(null);
  
  const requestId = getCurrentRequestId();

  useEffect(() => {
    if (!requestId) return;

    const pollRequest = async () => {
      const request = await storage.getRequest(requestId);
      if (request) {
        setCurrentRequest(request);
        
        if (request.status === 'completed') {
          setTimeout(() => {
            setLocation(`/splitter?id=${requestId}`);
          }, 1000);
        }
      }
    };

    pollRequest();
    const interval = setInterval(pollRequest, 2000);

    return () => clearInterval(interval);
  }, [requestId, setLocation]);

  if (!requestId) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-4">
        <p>No se encontró la solicitud.</p>
        <button 
          onClick={() => setLocation('/')} 
          className="mt-4 text-blue-500"
          data-testid="button-back"
        >
          Volver
        </button>
      </div>
    );
  }

  return (
    <div className="my-auto min-h-[60vh] flex flex-col items-center justify-center p-4">
      <div className="text-center space-y-6">
        <div className="relative inline-block">
          <div className="absolute inset-0 bg-blue-100 rounded-full blur-xl opacity-50 animate-pulse"></div>
          <Loader2 className="w-16 h-16 text-[#409bd6] animate-spin relative z-10" data-testid="loader-spinner" />
        </div>
        <div>
          <h2 className="text-xl font-medium text-gray-700 mb-2" data-testid="text-status">
            Procesando solicitud...
          </h2>
          <p className="text-gray-500 text-sm max-w-xs mx-auto">
            Por favor espere mientras validamos sus datos. No cierre esta ventana.
          </p>
        </div>
      </div>
    </div>
  );
}
