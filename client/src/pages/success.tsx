import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { storage } from "@/lib/storage";

export default function Success() {
  const [, setLocation] = useLocation();
  const [confirmed, setConfirmed] = useState(false);
  const [confirming, setConfirming] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get("session_id");
    const token = params.get("token");
    
    if (sessionId && token) {
      storage.confirmPayment(sessionId, token).then((success) => {
        setConfirmed(success);
        setConfirming(false);
      });
    } else {
      setConfirming(false);
    }
  }, []);

  if (confirming) {
    return (
      <div className="w-full bg-gray-50 min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <p className="text-gray-600">Confirmando pago...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full bg-gray-50 min-h-screen flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <CheckCircle className="w-12 h-12 text-green-600" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900 mb-2" data-testid="text-success">
          ¡Pago Exitoso!
        </h1>
        <p className="text-gray-600 mb-6">
          Tu pago ha sido procesado correctamente. Recibirás un comprobante en tu correo electrónico.
        </p>
        <Button
          onClick={() => setLocation("/")}
          className="bg-[#409bd6] hover:bg-[#358bc0] text-white px-8 py-3"
          data-testid="button-back-home"
        >
          Volver al inicio
        </Button>
      </div>
    </div>
  );
}
