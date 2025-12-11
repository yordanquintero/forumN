import { Link } from "wouter";
import { MapPin, Phone, Clock, RefreshCw } from "lucide-react";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col font-sans">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 py-4 shadow-sm">
        <div className="container mx-auto px-4 md:px-6 flex items-center gap-4">
          <div className="flex gap-1">
            <div className="bg-[#002e6d] text-white px-3 py-1 font-bold tracking-wider text-sm">
              FORUM
            </div>
            <div className="bg-[#002e6d] text-white px-3 py-1 font-bold tracking-wider text-sm">
              SALVUM
            </div>
          </div>
          <div className="h-6 w-px bg-gray-300 mx-2"></div>
          <h1 className="text-[#409bd6] text-xl font-light">Pago Express</h1>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow flex items-start justify-center py-12 bg-[#f4f6f8]">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white pt-12 pb-4 border-t border-gray-100">
        <div className="container mx-auto px-4 md:px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12 text-sm text-gray-600">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Dirección</h3>
                <p>Apoquindo 2929, piso -1 zócalo, Las Condes, Región Metropolitana</p>
              </div>
            </div>
            
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-gray-400 mt-0.5" />
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Contact Center</h3>
                <p className="font-medium">600 360 0077</p>
                <p>Lun - Vier 9:00 a 19:00</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock className="w-5 h-5 text-gray-400 mt-0.5" />
              <div>
                <h3 className="font-semibold text-gray-900 mb-1">Atención presencial</h3>
                <p>Lun - Vier 9:00 a 17:00</p>
              </div>
            </div>
          </div>
        </div>
        
        {/* Bottom Bar */}
        <div className="bg-gray-500 text-white py-4 text-center text-xs relative">
          <p>Forum 2025 todos los derechos reservados</p>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 bg-white p-1 rounded">
             <RefreshCw className="w-4 h-4 text-[#002e6d]" />
          </div>
        </div>
      </footer>
    </div>
  );
}
