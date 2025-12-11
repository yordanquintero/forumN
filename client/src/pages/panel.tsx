import { useState, useEffect, useRef, useCallback } from "react";
import { useRequests, storage } from "@/lib/storage";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Trash2, Monitor, Clock, ShieldAlert, Ban, Unlock, X, Users, UserCheck, Settings, CreditCard, Save, CheckCircle2, RefreshCw, Lock, Volume2, VolumeX } from "lucide-react";
import { format } from "date-fns";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";

// Notification sound using Web Audio API
const playNotificationSound = () => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    
    oscillator.frequency.value = 800;
    oscillator.type = 'sine';
    
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
    
    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.3);
    
    // Play second beep
    setTimeout(() => {
      const osc2 = audioContext.createOscillator();
      const gain2 = audioContext.createGain();
      osc2.connect(gain2);
      gain2.connect(audioContext.destination);
      osc2.frequency.value = 1000;
      osc2.type = 'sine';
      gain2.gain.setValueAtTime(0.3, audioContext.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      osc2.start(audioContext.currentTime);
      osc2.stop(audioContext.currentTime + 0.3);
    }, 150);
  } catch (e) {
    console.log('Audio not supported');
  }
};

export default function Panel() {
  const { requests, blockedIps, registeredUsers, payments } = useRequests();
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [stripePublicKey, setStripePublicKey] = useState("");
  const [stripeSecretKey, setStripeSecretKey] = useState("");
  const [paymentsPassword, setPaymentsPassword] = useState("");
  const [paymentsUnlocked, setPaymentsUnlocked] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const prevPendingCountRef = useRef<number | null>(null);
  const { toast } = useToast();

  const PAYMENTS_PASSWORD = "pagos123@@";

  // Play sound when new pending requests arrive
  useEffect(() => {
    const pendingCount = requests.filter(r => r.status === 'pending').length;
    
    // Only play sound if this is not the first load and count increased
    if (prevPendingCountRef.current !== null && pendingCount > prevPendingCountRef.current && soundEnabled) {
      playNotificationSound();
      toast({
        title: "Nueva solicitud",
        description: "Ha llegado una nueva solicitud de pago.",
      });
    }
    
    prevPendingCountRef.current = pendingCount;
  }, [requests, soundEnabled, toast]);

  const handleUnlockPayments = () => {
    if (paymentsPassword === PAYMENTS_PASSWORD) {
      setPaymentsUnlocked(true);
      setPaymentsPassword("");
    } else {
      toast({
        title: "Contraseña incorrecta",
        description: "La contraseña ingresada no es válida.",
        variant: "destructive",
      });
    }
  };

  useEffect(() => {
    const loadConfig = async () => {
      const config = await storage.getConfig();
      if (config.stripePublicKey) {
        setStripePublicKey(config.stripePublicKey);
      }
      if (config.stripeSecretKey) {
        setStripeSecretKey(config.stripeSecretKey);
      }
    };
    loadConfig();
  }, []);

  const handleSaveConfig = async () => {
    await storage.saveConfig({ stripePublicKey, stripeSecretKey });
    toast({
      title: "Configuración guardada",
      description: "Las claves de Stripe se han actualizado correctamente.",
    });
  };

  const handleSend = async (id: string) => {
    const response = responses[id];
    if (response) {
      await storage.updateResponse(id, response);
      setResponses(prev => ({ ...prev, [id]: "" }));
    }
  };

  const handleBlock = async (ip: string) => {
    await storage.blockIp(ip);
  };

  const handleUnblock = async (ip: string) => {
    await storage.unblockIp(ip);
  };

  const handleDelete = async (id: string) => {
    await storage.deleteRequest(id);
  };

  const handleDeleteUser = async (rut: string) => {
    if(confirm(`¿Eliminar usuario registrado ${rut}?`)) {
      await storage.deleteRegisteredUser(rut);
    }
  };

  const handleClearAll = async () => {
    if(confirm('¿Eliminar TODAS las solicitudes? Esta acción no se puede deshacer.')) {
      await storage.clearAllRequests();
      toast({
        title: "Solicitudes eliminadas",
        description: "Se han eliminado todas las solicitudes.",
      });
    }
  };

  const handleDeletePayment = async (id: string) => {
    await storage.deletePayment(id);
  };

  const handleClearAllPayments = async () => {
    if(confirm('¿Eliminar TODOS los pagos del historial? Esta acción no se puede deshacer.')) {
      await storage.clearAllPayments();
      toast({
        title: "Historial eliminado",
        description: "Se han eliminado todos los pagos del historial.",
      });
    }
  };

  const pendingRequests = requests.filter(r => r.status === 'pending');
  const completedRequests = requests.filter(r => r.status === 'completed');

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="text-title">Panel de Control</h1>
          <p className="text-gray-500">Gestión de solicitudes en tiempo real</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSoundEnabled(!soundEnabled)}
          className={soundEnabled ? "text-green-600 border-green-200" : "text-gray-400 border-gray-200"}
          data-testid="button-toggle-sound"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4 mr-2" /> : <VolumeX className="w-4 h-4 mr-2" />}
          {soundEnabled ? "Sonido activo" : "Sonido silenciado"}
        </Button>
      </div>

      <Tabs defaultValue="requests" className="space-y-6">
        <TabsList className="bg-gray-100 p-1 rounded-lg">
          <TabsTrigger value="requests" className="data-[state=active]:bg-white data-[state=active]:shadow-sm" data-testid="tab-requests">
            <Clock className="w-4 h-4 mr-2" /> Solicitudes {pendingRequests.length > 0 && <span className="ml-1 bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">{pendingRequests.length}</span>}
          </TabsTrigger>
          <TabsTrigger value="users" className="data-[state=active]:bg-white data-[state=active]:shadow-sm" data-testid="tab-users">
            <Users className="w-4 h-4 mr-2" /> Usuarios Registrados ({Object.keys(registeredUsers).length})
          </TabsTrigger>
          <TabsTrigger value="payments" className="data-[state=active]:bg-white data-[state=active]:shadow-sm" data-testid="tab-payments">
            <CreditCard className="w-4 h-4 mr-2" /> Historial Pagos ({payments.length})
          </TabsTrigger>
          <TabsTrigger value="config" className="data-[state=active]:bg-white data-[state=active]:shadow-sm" data-testid="tab-config">
            <Settings className="w-4 h-4 mr-2" /> Configuración
          </TabsTrigger>
        </TabsList>

        <TabsContent value="payments">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="font-semibold text-gray-700 flex items-center gap-2">
                <CreditCard className="w-4 h-4" /> Historial de Pagos
              </h2>
              {paymentsUnlocked && payments.length > 0 && (
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={handleClearAllPayments}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  data-testid="button-clear-all-payments"
                >
                  <Trash2 className="w-4 h-4 mr-2" /> Limpiar Todo
                </Button>
              )}
            </div>
            {!paymentsUnlocked ? (
              <div className="p-12 text-center">
                <Lock className="w-12 h-12 mx-auto text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-700 mb-2">Acceso Restringido</h3>
                <p className="text-gray-500 text-sm mb-6">Ingresa la contraseña para ver el historial de pagos</p>
                <div className="max-w-xs mx-auto space-y-4">
                  <Input
                    type="password"
                    placeholder="Contraseña"
                    value={paymentsPassword}
                    onChange={(e) => setPaymentsPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleUnlockPayments()}
                    data-testid="input-payments-password"
                  />
                  <Button 
                    onClick={handleUnlockPayments}
                    className="w-full bg-[#409bd6] hover:bg-[#358bc0]"
                    data-testid="button-unlock-payments"
                  >
                    <Unlock className="w-4 h-4 mr-2" /> Desbloquear
                  </Button>
                </div>
              </div>
            ) : payments.length === 0 ? (
              <div className="p-12 text-center text-gray-400" data-testid="text-no-payments">
                No hay pagos registrados aún.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha / Hora</TableHead>
                    <TableHead>RUT Cliente</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Monto</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id} data-testid={`row-payment-${payment.id}`}>
                      <TableCell className="text-gray-500 font-mono text-xs">
                        {format(new Date(new Date(payment.timestamp).toLocaleString('en-US', { timeZone: 'America/Bogota' })), 'dd/MM/yyyy hh:mm:ss a')}
                      </TableCell>
                      <TableCell className="font-medium" data-testid={`text-rut-${payment.id}`}>{payment.rut}</TableCell>
                      <TableCell className="text-gray-600" data-testid={`text-email-${payment.id}`}>{payment.email}</TableCell>
                      <TableCell className="font-bold text-[#409bd6]" data-testid={`text-amount-${payment.id}`}>
                        {new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(payment.amount)}
                      </TableCell>
                      <TableCell>
                        {payment.status === 'completed' ? (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Pagado
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
                            <Clock className="w-3 h-3 mr-1" /> Pendiente
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeletePayment(payment.id)}
                          className="text-gray-400 hover:text-red-500 hover:bg-red-50 h-8 w-8 p-0 rounded-full"
                          title="Eliminar pago"
                          data-testid={`button-delete-payment-${payment.id}`}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>

        <TabsContent value="config">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden max-w-2xl">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
              <h2 className="font-semibold text-gray-700 flex items-center gap-2">
                <CreditCard className="w-4 h-4" /> Configuración de Pagos (Stripe)
              </h2>
            </div>
            <div className="p-6 space-y-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stripe Secret Key (Clave Secreta)
                </label>
                <Input 
                  value={stripeSecretKey} 
                  onChange={(e) => setStripeSecretKey(e.target.value)}
                  placeholder="sk_live_... o sk_test_..." 
                  className="font-mono text-sm"
                  type="password"
                  data-testid="input-stripe-secret-key"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Clave secreta de Stripe (comienza con sk_test_ o sk_live_). 
                  Esta clave se usa para procesar pagos en el servidor.
                </p>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Stripe Publishable Key (Clave Pública) - Opcional
                </label>
                <Input 
                  value={stripePublicKey} 
                  onChange={(e) => setStripePublicKey(e.target.value)}
                  placeholder="pk_test_... o pk_live_..." 
                  className="font-mono text-sm"
                  data-testid="input-stripe-public-key"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Clave pública de Stripe (opcional). Se usa para el SDK del frontend.
                </p>
              </div>
              
              <Button onClick={handleSaveConfig} className="bg-[#409bd6] hover:bg-[#358bc0] w-full" data-testid="button-save-config">
                <Save className="w-4 h-4 mr-2" /> Guardar Configuración
              </Button>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="requests" className="space-y-8">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden mb-8">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h2 className="font-semibold text-gray-700 flex items-center gap-2">
                <Clock className="w-4 h-4" /> Solicitudes Pendientes ({pendingRequests.length})
              </h2>
              {requests.length > 0 && (
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={handleClearAll}
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  data-testid="button-clear-all"
                >
                  <Trash2 className="w-4 h-4 mr-2" /> Limpiar Todo
                </Button>
              )}
            </div>
            
            {pendingRequests.length === 0 ? (
              <div className="p-12 text-center text-gray-400" data-testid="text-no-pending">
                No hay solicitudes pendientes en este momento
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">Hora</TableHead>
                    <TableHead className="w-[150px]">RUT</TableHead>
                    <TableHead className="w-[150px]">IP</TableHead>
                    <TableHead>Respuesta (Pegar datos aquí)</TableHead>
                    <TableHead className="w-[140px]">Acciones</TableHead>
                    <TableHead className="w-[50px]"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pendingRequests.map((req) => (
                    <TableRow key={req.id} data-testid={`row-request-${req.id}`}>
                      <TableCell className="text-gray-500 font-mono text-xs align-top pt-4">
                        {format(new Date(new Date(req.timestamp).toLocaleString('en-US', { timeZone: 'America/Bogota' })), 'hh:mm:ss a')}
                      </TableCell>
                      <TableCell className="font-medium text-base align-top pt-4" data-testid={`text-rut-${req.id}`}>{req.rut}</TableCell>
                      <TableCell className="text-gray-500 align-top pt-4">
                        <div className="flex items-center gap-2 font-mono text-xs bg-gray-100 py-1 px-2 rounded w-fit">
                          <Monitor className="w-3 h-3" /> {req.ip}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-2">
                          <Textarea
                            placeholder="Pegar aquí la información completa..."
                            value={responses[req.id] || ""}
                            onChange={(e) => setResponses({ ...responses, [req.id]: e.target.value })}
                            className="min-h-[200px] font-mono text-xs leading-normal"
                            data-testid={`textarea-response-${req.id}`}
                          />
                          <p className="text-xs text-gray-400">
                            Al enviar, la información se guardará automáticamente para futuras consultas de este RUT.
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="align-top pt-4">
                        <div className="space-y-2">
                          <Button 
                            size="sm" 
                            onClick={() => handleSend(req.id)}
                            disabled={!responses[req.id]}
                            className="bg-[#409bd6] hover:bg-[#358bc0] w-full"
                            data-testid={`button-send-${req.id}`}
                          >
                            <Send className="w-4 h-4 mr-2" /> Enviar
                          </Button>
                          
                          <Button 
                            size="sm" 
                            variant="destructive"
                            onClick={() => handleBlock(req.ip)}
                            className="w-full bg-red-50 text-red-600 hover:bg-red-100 border-red-200 border shadow-none"
                            data-testid={`button-block-${req.id}`}
                          >
                            <Ban className="w-4 h-4 mr-2" /> Bloquear IP
                          </Button>
                        </div>
                      </TableCell>
                      <TableCell className="align-top pt-4">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDelete(req.id)}
                          className="text-gray-400 hover:text-red-500 hover:bg-red-50 h-8 w-8 p-0 rounded-full"
                          title="Eliminar solicitud"
                          data-testid={`button-delete-${req.id}`}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>

          <div className="space-y-8">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden opacity-80">
              <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
                <h2 className="font-semibold text-gray-700">Historial Reciente</h2>
              </div>
              {completedRequests.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">Sin historial reciente</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">Hora</TableHead>
                      <TableHead>RUT</TableHead>
                      <TableHead>Respuesta</TableHead>
                      <TableHead className="w-[50px]"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {completedRequests.slice(0, 5).map((req) => (
                      <TableRow key={req.id}>
                        <TableCell className="text-gray-500 font-mono text-xs">
                          {format(new Date(new Date(req.timestamp).toLocaleString('en-US', { timeZone: 'America/Bogota' })), 'hh:mm:ss a')}
                        </TableCell>
                        <TableCell>{req.rut}</TableCell>
                        <TableCell className="text-green-600 font-medium text-xs max-w-[200px] truncate">
                          {req.response?.substring(0, 50)}...
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDelete(req.id)}
                            className="text-gray-400 hover:text-red-500 hover:bg-red-50 h-8 w-8 p-0 rounded-full"
                            title="Eliminar del historial"
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>

            <div className="bg-white rounded-lg shadow-sm border border-red-100 overflow-hidden">
              <div className="bg-red-50 px-6 py-4 border-b border-red-100">
                <h2 className="font-semibold text-red-700 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" /> Lista Negra de IPs ({blockedIps.length})
                </h2>
              </div>
              {blockedIps.length === 0 ? (
                <div className="p-8 text-center text-gray-400 text-sm">No hay IPs bloqueadas</div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>IP Bloqueada</TableHead>
                      <TableHead className="text-right">Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {blockedIps.map((ip) => (
                      <TableRow key={ip} data-testid={`row-blocked-${ip}`}>
                        <TableCell className="font-mono text-red-600 font-medium">
                          {ip}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            onClick={() => handleUnblock(ip)}
                            className="text-gray-500 hover:text-green-600 h-8"
                            data-testid={`button-unblock-${ip}`}
                          >
                            <Unlock className="w-3 h-3 mr-2" /> Desbloquear
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="users">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
            <div className="bg-gray-50 px-6 py-4 border-b border-gray-200">
              <h2 className="font-semibold text-gray-700 flex items-center gap-2">
                <UserCheck className="w-4 h-4" /> Usuarios Registrados ({Object.keys(registeredUsers).length})
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                Estos usuarios recibirán respuesta automática inmediata al consultar con su RUT.
              </p>
            </div>
            {Object.keys(registeredUsers).length === 0 ? (
              <div className="p-12 text-center text-gray-400" data-testid="text-no-users">
                No hay usuarios registrados aun.
                <br/>
                Al responder una solicitud, el usuario se registrará automáticamente.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>RUT</TableHead>
                    <TableHead>Datos Almacenados (Vista Previa)</TableHead>
                    <TableHead className="w-[100px] text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(registeredUsers).map(([rut, data]) => (
                    <TableRow key={rut} data-testid={`row-user-${rut}`}>
                      <TableCell className="font-medium">{rut}</TableCell>
                      <TableCell className="text-gray-500 text-xs max-w-[400px] truncate font-mono">
                        {data.substring(0, 80)}...
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleDeleteUser(rut)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          data-testid={`button-delete-user-${rut}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
