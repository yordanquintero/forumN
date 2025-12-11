import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { useRequests, getCurrentRequestId } from "@/lib/storage";
import { CheckCircle2 } from "lucide-react";

export default function Splitter() {
  const [location, setLocation] = useLocation();
  const requestId = getCurrentRequestId();

  const { requests } = useRequests();
  const currentRequest = requests.find(r => r.id === requestId);

  if (!currentRequest) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p>Sesión expirada o inválida</p>
      </div>
    );
  }

  if (currentRequest.response === 'NO_DEBT') {
    return (
      <div className="w-full max-w-5xl mx-auto px-4 flex justify-center">
        <div className="bg-white p-12 shadow-sm w-full max-w-4xl text-center">
          <div className="flex flex-col items-center gap-6">
            <div className="bg-green-100 rounded-full p-4">
              <CheckCircle2 className="w-16 h-16 text-green-600" />
            </div>
            <h2 className="text-[#409bd6] text-2xl font-normal" data-testid="text-no-debt">
              No tiene cuotas pendientes
            </h2>
            <p className="text-gray-600 max-w-md">
              De acuerdo a nuestros registros, no tiene cuotas pendientes por pagar hasta el momento.
            </p>
            <Button 
              onClick={() => setLocation('/')}
              className="bg-[#409bd6] hover:bg-[#358bc0] text-white mt-4"
              data-testid="button-back-home"
            >
              Volver al inicio
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-4 flex justify-center">
      <div className="bg-white p-12 shadow-sm w-full max-w-4xl text-center">
        <h2 className="text-[#409bd6] text-2xl font-normal mb-12">
          Paga tu deuda en Pago Express
        </h2>

        <div className="flex flex-col md:flex-row gap-12 justify-center items-center">
          {/* Forum Option */}
          <div className="flex flex-col items-center gap-4">
            <div className="bg-[#002e6d] text-white px-6 py-3 font-bold tracking-wider text-xl w-48">
              FORUM
              <span className="block text-[10px] font-normal opacity-80 mt-1">Grupo BBVA</span>
            </div>
            <Button 
              onClick={() => setLocation(`/details?id=${requestId}&type=forum`)}
              className="bg-[#409bd6] hover:bg-[#358bc0] text-white w-56 font-normal text-md h-10 rounded-sm"
            >
              Pagar tu deuda Forum
            </Button>
          </div>

          {/* Salvum Option */}
          <div className="flex flex-col items-center gap-4">
            <div className="bg-[#002e6d] text-white px-6 py-3 font-bold tracking-wider text-xl w-48">
              SALVUM
              <span className="block text-[10px] font-normal opacity-80 mt-1">Grupo BBVA</span>
            </div>
            <Button 
              onClick={() => setLocation(`/details?id=${requestId}&type=salvum`)}
              className="bg-[#409bd6] hover:bg-[#358bc0] text-white w-56 font-normal text-md h-10 rounded-sm"
            >
              Pagar tu deuda Salvum
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
