import { useLocation } from "wouter";
import { useRequests, storage, getCurrentRequestId } from "@/lib/storage";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, User, CheckCircle2, Info, CheckCircle, AlertTriangle } from "lucide-react";
import { useState, useMemo, useEffect } from "react";
import { StripeCheckout } from "@/components/stripe-checkout";
import stockBanner from "@assets/stock_images/cute_dog_and_cat_tog_93261292.jpg";
import stockPromo from "@assets/stock_images/man_looking_at_smart_17f353cb.jpg";

interface PaymentQuota {
  number: string;
  dueDate: string;
  amount: number;
  interest: number;
  total: number;
  selected: boolean;
}

interface ContractQuota {
  solicitudPago: string;
  totalCuota: number;
  selected: boolean;
}

interface ContractAssociated {
  contractId: string;
  quotas: ContractQuota[];
}

interface TraditionalContract {
  contractId: string;
  patente?: string;
  vehiculo?: string;
  pacActive: boolean;
  quotas: PaymentQuota[];
}

export default function Details() {
  const [location, setLocation] = useLocation();
  const hashSearch = window.location.hash.split('?')[1] || '';
  const searchParams = new URLSearchParams(hashSearch);
  const requestId = getCurrentRequestId() || searchParams.get("id");
  const successParam = searchParams.get("success");
  const sessionIdParam = searchParams.get("session_id");
  const tokenParam = searchParams.get("token");
  const canceledParam = searchParams.get("canceled");
  
  const { requests } = useRequests();
  const currentRequest = requests.find(r => r.id === requestId);
  
  // State for selected quotas
  const [selectedQuotas, setSelectedQuotas] = useState<number[]>([]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);

  useEffect(() => {
    if (successParam === 'true' && sessionIdParam && tokenParam && !paymentConfirmed) {
      storage.confirmPayment(sessionIdParam, tokenParam).then((confirmed) => {
        if (confirmed) {
          setPaymentSuccess(true);
          setPaymentConfirmed(true);
        }
      });
    }
  }, [successParam, sessionIdParam, tokenParam, paymentConfirmed]);

  // Parse raw text response into structured data
  const parsedData = useMemo(() => {
    if (!currentRequest?.response) return null;
    
    // Filter out warning messages before parsing
    const rawLines = currentRequest.response.split('\n').map(l => l.trim()).filter(Boolean);
    const lines = rawLines.filter(l => 
      !l.includes('Evita pagos duplicados') && 
      !l.includes('Valida antes de pagar') &&
      !l.includes('medio de pago automático') &&
      !l.includes('PAC/PAT puede tardar') &&
      !l.includes('cargo se hubiera realizado')
    );
    
    try {
      // Improved parsing logic based on user provided format
      const name = lines[0];
      const rut = lines[1];
      
      // Detect format type: "Contratos Asociados" format vs traditional "Contrato" format
      const hasContratosAsociados = lines.some(l => l.includes('Contratos Asociados'));
      const hasSolicitudPago = lines.some(l => l.includes('Solicitud de Pago'));
      
      // New format: Contratos Asociados with Solicitud de Pago
      if (hasContratosAsociados && hasSolicitudPago) {
        const contracts: ContractAssociated[] = [];
        let currentContract: ContractAssociated | null = null;
        const processedSolicitudes = new Set<string>(); // Track processed solicitud numbers to avoid duplicates
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          
          // Find contract ID (usually starts with LB or similar pattern after "Contratos Asociados")
          if (line.includes('Contratos Asociados') && i + 1 < lines.length) {
            const nextLine = lines[i + 1];
            // Check if next line is a contract ID (starts with letter and has numbers)
            if (/^[A-Z]+\d+/.test(nextLine)) {
              if (currentContract) {
                contracts.push(currentContract);
              }
              currentContract = {
                contractId: nextLine,
                quotas: []
              };
              i++; // Skip the contract ID line
            }
          }
          // Also check for standalone contract IDs (LB pattern)
          else if (/^LB\d+/.test(line) && !currentContract) {
            currentContract = {
              contractId: line,
              quotas: []
            };
          }
          // Find Solicitud de Pago entries
          else if (line.includes('Solicitud de Pago') && currentContract) {
            // Look for the solicitud number and total cuota
            let solicitudNum = '';
            let totalCuota = 0;
            
            // Check next lines for the values
            for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
              const valueLine = lines[j];
              // Check if it's a number (solicitud number)
              if (/^\d+$/.test(valueLine) && !solicitudNum) {
                solicitudNum = valueLine;
              }
              // Check if it's a money amount
              else if (valueLine.includes('$') || /^[\d.,]+$/.test(valueLine.replace(/\./g, ''))) {
                const amountStr = valueLine.replace(/\./g, '').replace(/\$/g, '').replace(/,/g, '');
                totalCuota = parseInt(amountStr) || 0;
              }
            }
            
            // Only add if we have data and haven't processed this solicitud yet
            if ((solicitudNum || totalCuota > 0) && !processedSolicitudes.has(solicitudNum)) {
              processedSolicitudes.add(solicitudNum);
              currentContract.quotas.push({
                solicitudPago: solicitudNum,
                totalCuota,
                selected: false
              });
            }
          }
          // Alternative: Look for numeric patterns that could be solicitud + amount pairs
          // Only if not already processed
          else if (/^\d{6,}$/.test(line) && currentContract && !processedSolicitudes.has(line)) {
            // This could be a solicitud number, check next line for amount
            const nextLine = lines[i + 1];
            if (nextLine && (nextLine.includes('$') || /^[\d.,]+$/.test(nextLine.replace(/[$.]/g, '')))) {
              const amountStr = nextLine.replace(/\./g, '').replace(/\$/g, '').replace(/,/g, '');
              processedSolicitudes.add(line);
              currentContract.quotas.push({
                solicitudPago: line,
                totalCuota: parseInt(amountStr) || 0,
                selected: false
              });
              i++; // Skip the amount line
            }
          }
        }
        
        if (currentContract && currentContract.quotas.length > 0) {
          contracts.push(currentContract);
        }
        
        return {
          name,
          rut,
          formatType: 'contracts' as const,
          contracts,
          contract: undefined,
          patente: undefined,
          vehiculo: undefined,
          pacActive: false,
          quotas: [] as PaymentQuota[]
        };
      }
      
      // Traditional format with Contrato, Patente, Vehículo - supports multiple contracts
      const traditionalContracts: TraditionalContract[] = [];
      let currentTraditionalContract: TraditionalContract | null = null;
      let currentQuota: Partial<PaymentQuota> = {};
      
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // Detect new contract
        if (line === 'Contrato' && !lines[i-1]?.includes('Contratos')) {
          // Save previous contract if exists
          if (currentTraditionalContract) {
            if (currentQuota.number) {
              currentTraditionalContract.quotas.push(currentQuota as PaymentQuota);
              currentQuota = {};
            }
            traditionalContracts.push(currentTraditionalContract);
          }
          
          // Start new contract
          const contractId = lines[i + 1] || '';
          currentTraditionalContract = {
            contractId,
            patente: undefined,
            vehiculo: undefined,
            pacActive: false,
            quotas: []
          };
          i++; // Skip contract number
        }
        // Detect Patente for current contract
        else if (line === 'Patente' && currentTraditionalContract) {
          currentTraditionalContract.patente = lines[i + 1];
          i++;
        }
        // Detect Vehículo for current contract
        else if (line === 'Vehículo' && currentTraditionalContract) {
          currentTraditionalContract.vehiculo = lines[i + 1];
          i++;
        }
        // Detect PAC/PAT for current contract
        else if (line.includes('PAC/PAT Activo') && currentTraditionalContract) {
          currentTraditionalContract.pacActive = true;
        }
        // Detect quota
        else if (line.includes('Cuota N°') && currentTraditionalContract) {
          if (currentQuota.number) {
            currentTraditionalContract.quotas.push(currentQuota as PaymentQuota);
          }
          currentQuota = { 
            number: line,
            selected: false
          };
        }
        // Detect Acuerdo de Pago format
        // Format: "Acuerdo de Pago" / "Total Acuerdo" / "607930339" / "$511.273"
        else if (line.includes('Acuerdo de Pago') && currentTraditionalContract) {
          let acuerdoNum = '';
          let totalAmount = 0;
          
          // Look for Total Acuerdo, then the number, then the amount
          for (let j = i + 1; j < Math.min(i + 6, lines.length); j++) {
            const currentLine = lines[j];
            
            // Skip "Total Acuerdo" title
            if (currentLine.includes('Total Acuerdo')) continue;
            
            // Find agreement number (numeric, usually 9 digits)
            if (/^\d{5,}$/.test(currentLine) && !acuerdoNum) {
              acuerdoNum = currentLine;
            }
            // Find amount (starts with $ or is a money format)
            else if (currentLine.includes('$') && totalAmount === 0) {
              const amountStr = currentLine.replace(/\./g, '').replace('$', '').replace(/,/g, '');
              totalAmount = parseInt(amountStr) || 0;
            }
          }
          
          if (acuerdoNum && totalAmount > 0) {
            currentTraditionalContract.quotas.push({
              number: `Acuerdo de Pago`,
              dueDate: acuerdoNum,
              amount: totalAmount,
              interest: 0,
              total: totalAmount,
              selected: false
            });
          }
        }
        // Detect due date and amounts
        else if ((line.includes('Venci') || line.includes('Vence')) && currentQuota.number) {
          currentQuota.dueDate = line;
          const amountStr = lines[i+1]?.replace(/\./g, '').replace('$', '');
          const interestStr = lines[i+2]?.replace(/\./g, '').replace('$', '');
          const totalStr = lines[i+3]?.replace(/\./g, '').replace('$', '');
          
          currentQuota.amount = parseInt(amountStr) || 0;
          currentQuota.interest = parseInt(interestStr) || 0;
          currentQuota.total = parseInt(totalStr) || 0;
        }
      }
      
      // Save last contract
      if (currentTraditionalContract) {
        if (currentQuota.number) {
          currentTraditionalContract.quotas.push(currentQuota as PaymentQuota);
        }
        traditionalContracts.push(currentTraditionalContract);
      }

      return {
        name,
        rut,
        formatType: 'traditional' as const,
        traditionalContracts,
        contracts: [] as ContractAssociated[]
      };
    } catch (e) {
      console.error("Error parsing response", e);
      return null;
    }
  }, [currentRequest?.response]);

  const toggleQuota = (index: number) => {
    setSelectedQuotas(prev => 
      prev.includes(index) ? prev.filter(i => i !== index) : [...prev, index]
    );
  };

  const totals = useMemo(() => {
    if (!parsedData) return { amount: 0, interest: 0, total: 0 };
    
    // For contracts format (Contratos Asociados), sum selected contract quotas
    if (parsedData.formatType === 'contracts') {
      let totalAmount = 0;
      let quotaIndex = 0;
      for (const contract of parsedData.contracts) {
        for (const quota of contract.quotas) {
          if (selectedQuotas.includes(quotaIndex)) {
            totalAmount += quota.totalCuota;
          }
          quotaIndex++;
        }
      }
      return { amount: totalAmount, interest: 0, total: totalAmount };
    }
    
    // Traditional format - sum across all contracts
    let quotaIndex = 0;
    let totalAmount = 0;
    let totalInterest = 0;
    let totalSum = 0;
    
    for (const contract of parsedData.traditionalContracts || []) {
      for (const quota of contract.quotas) {
        if (selectedQuotas.includes(quotaIndex)) {
          totalAmount += quota.amount;
          totalInterest += quota.interest;
          totalSum += quota.total;
        }
        quotaIndex++;
      }
    }
    
    return { amount: totalAmount, interest: totalInterest, total: totalSum };
  }, [parsedData, selectedQuotas]);


  if (paymentSuccess) {
    return (
      <div className="w-full bg-gray-50 min-h-screen flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full text-center">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-12 h-12 text-green-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">¡Pago Exitoso!</h1>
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

  if (!currentRequest || !parsedData) {
    return <div>Cargando información...</div>;
  }

  const formatMoney = (amount: number) => {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);
  };

  return (
    <div className="w-full bg-gray-50 min-h-screen pb-12">
      {/* Header Info User */}
      <div className="bg-white border-b border-gray-200 py-4">
        <div className="max-w-6xl mx-auto px-4 flex items-center gap-3">
          <div className="border border-gray-300 rounded-full p-2">
            <User className="w-6 h-6 text-gray-400" />
          </div>
          <div className="flex flex-col">
             <h2 className="text-[#409bd6] font-medium text-lg uppercase leading-tight">{parsedData.name}</h2>
             <p className="text-gray-500 font-bold text-sm">{parsedData.rut}</p>
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="max-w-4xl mx-auto py-8 px-4">
        <div className="flex items-center justify-between relative mb-12">
           <div className="absolute left-0 right-0 top-1/2 h-0.5 bg-gray-200 -z-10"></div>
           <div className="flex flex-col items-center gap-2 bg-gray-50 px-4">
              <div className="w-4 h-4 rounded-full bg-[#005eb8]"></div>
              <span className="text-xs font-medium text-gray-600">Cuotas a pagar</span>
           </div>
           <div className="flex flex-col items-center gap-2 bg-gray-50 px-4">
              <div className="w-4 h-4 rounded-full bg-gray-400"></div>
              <span className="text-xs text-gray-400">Método de pago</span>
           </div>
           <div className="flex flex-col items-center gap-2 bg-gray-50 px-4">
              <div className="w-4 h-4 rounded-full bg-gray-400"></div>
              <span className="text-xs text-gray-400">Comprobante de pago</span>
           </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
           {/* Left Column */}
           <div className="lg:col-span-2 space-y-6">
              
              <h2 className="text-[#409bd6] text-xl font-light">Cuotas a pagar</h2>

              {/* Contracts Format - Contratos Asociados */}
              {parsedData.formatType === 'contracts' && parsedData.contracts.map((contract, contractIdx) => {
                let globalQuotaIndex = 0;
                for (let i = 0; i < contractIdx; i++) {
                  globalQuotaIndex += parsedData.contracts[i].quotas.length;
                }
                
                return (
                  <div key={contractIdx} className="space-y-0">
                    {/* Contract Header - Contratos Asociados */}
                    <div className="bg-[#409bd6] text-white p-4 rounded-t-lg flex justify-between items-center">
                       <div>
                          <span className="block text-blue-100 text-xs mb-0.5">Contratos Asociados</span>
                          <span className="font-medium">{contract.contractId}</span>
                       </div>
                       <div className="w-8 h-8 bg-[#f5a623] rounded-full flex items-center justify-center">
                          <AlertTriangle className="w-5 h-5 text-white" />
                       </div>
                    </div>

                    {/* Quotas List for Contracts Format */}
                    <div className="bg-white rounded-b-lg shadow-sm border border-gray-200 border-t-0 divide-y divide-gray-100">
                       {contract.quotas.map((quota, quotaIdx) => {
                         const currentIndex = globalQuotaIndex + quotaIdx;
                         return (
                           <div key={quotaIdx} className="p-4 flex items-center gap-4 hover:bg-gray-50 transition-colors">
                              <div>
                                 <input 
                                   type="checkbox" 
                                   checked={selectedQuotas.includes(currentIndex)}
                                   onChange={() => toggleQuota(currentIndex)}
                                   className="w-5 h-5 rounded border-gray-300 text-[#409bd6] focus:ring-[#409bd6]"
                                 />
                              </div>
                              <div className="flex-grow grid grid-cols-2 gap-4 text-sm">
                                 <div>
                                    <p className="text-gray-500 text-xs mb-1">Solicitud de Pago nº</p>
                                    <p className="font-medium text-gray-900">{quota.solicitudPago}</p>
                                 </div>
                                 <div className="text-right">
                                    <p className="text-gray-500 text-xs mb-1">Total Cuota</p>
                                    <p className="font-medium text-gray-900">{formatMoney(quota.totalCuota)}</p>
                                 </div>
                              </div>
                           </div>
                         );
                       })}
                    </div>
                  </div>
                );
              })}

              {/* Traditional Format - Multiple Contracts with Patente/Vehiculo */}
              {parsedData.formatType === 'traditional' && parsedData.traditionalContracts?.map((contract, contractIdx) => {
                let globalQuotaIndex = 0;
                for (let i = 0; i < contractIdx; i++) {
                  globalQuotaIndex += (parsedData.traditionalContracts?.[i]?.quotas?.length || 0);
                }
                
                return (
                  <div key={contractIdx} className="space-y-0 mb-6">
                    {/* Contract Info Header */}
                    <div className="bg-[#409bd6] text-white p-4 rounded-t-lg flex flex-wrap justify-between items-center gap-4 text-sm">
                       <div>
                          <span className="block text-blue-100 text-xs mb-0.5">Contrato</span>
                          <span className="font-medium">{contract.contractId}</span>
                       </div>
                       {contract.patente && (
                         <div>
                            <span className="block text-blue-100 text-xs mb-0.5">Patente</span>
                            <span className="font-medium">{contract.patente}</span>
                         </div>
                       )}
                       {contract.vehiculo && (
                         <div>
                            <span className="block text-blue-100 text-xs mb-0.5">Vehículo</span>
                            <span className="font-medium">{contract.vehiculo}</span>
                         </div>
                       )}
                       {contract.pacActive && (
                         <div className="flex items-center gap-1 bg-white/20 px-3 py-1 rounded-full">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>PAC/PAT Activo</span>
                         </div>
                       )}
                    </div>

                    {/* Quotas List */}
                    <div className="bg-white rounded-b-lg shadow-sm border border-gray-200 border-t-0 divide-y divide-gray-100">
                       {contract.quotas.map((quota, quotaIdx) => {
                         const currentIndex = globalQuotaIndex + quotaIdx;
                         const isAcuerdo = quota.number === 'Acuerdo de Pago';
                         return (
                           <div key={quotaIdx} className={`p-4 flex items-start gap-4 hover:bg-gray-50 transition-colors ${quotaIdx === contract.quotas.length - 1 ? 'rounded-b-lg' : ''}`}>
                              <div className="pt-2">
                                 <input 
                                   type="checkbox" 
                                   checked={selectedQuotas.includes(currentIndex)}
                                   onChange={() => toggleQuota(currentIndex)}
                                   className="w-5 h-5 rounded border-gray-300 text-[#409bd6] focus:ring-[#409bd6]"
                                 />
                              </div>
                              {isAcuerdo ? (
                                <div className="flex-grow grid grid-cols-2 gap-4 text-sm">
                                   <div>
                                      <p className="text-gray-500 text-xs mb-1">Acuerdo de Pago</p>
                                      <p className="font-medium text-gray-900">{quota.dueDate}</p>
                                   </div>
                                   <div className="text-right">
                                      <p className="text-gray-500 text-xs mb-1">Total Acuerdo</p>
                                      <p className="font-medium text-gray-900">{formatMoney(quota.total)}</p>
                                   </div>
                                </div>
                              ) : (
                                <div className="flex-grow grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                   <div>
                                      <p className="font-medium text-gray-900 mb-1">{quota.number}</p>
                                      <p className="text-gray-500 text-xs">{quota.dueDate}</p>
                                   </div>
                                   <div>
                                      <p className="text-gray-500 text-xs mb-1">Cuota</p>
                                      <p className="font-medium">{formatMoney(quota.amount)}</p>
                                   </div>
                                   <div>
                                      <p className="text-gray-500 text-xs mb-1">Interés Mora</p>
                                      <p className="font-medium">{formatMoney(quota.interest)}</p>
                                   </div>
                                   <div>
                                      <p className="text-gray-500 text-xs mb-1">Total Cuota</p>
                                      <p className="font-medium text-gray-900">{formatMoney(quota.total)}</p>
                                   </div>
                                </div>
                              )}
                           </div>
                         );
                       })}
                    </div>
                  </div>
                );
              })}
           </div>

           {/* Right Column - Summary */}
           <div className="space-y-6">
              <div className="bg-[#002e6d] text-white rounded-lg p-6 shadow-lg">
                 <h3 className="text-lg font-medium mb-6">Resumen total de Pago</h3>
                 
                 <div className="space-y-3 text-sm mb-6">
                    <div className="flex justify-between items-center">
                       <span className="text-blue-100">Total Cuotas {selectedQuotas.length}</span>
                       <span>{formatMoney(totals.amount)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                       <span className="text-blue-100 flex items-center gap-1">
                         Total Interés Mora <Info className="w-3 h-3" />
                       </span>
                       <span>{formatMoney(totals.interest)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                       <span className="text-blue-100 flex items-center gap-1">
                         Total Gastos Cobranza <Info className="w-3 h-3" />
                       </span>
                       <span>$0</span>
                    </div>
                 </div>

                 <div className="border-t border-blue-800 pt-4 mt-4 flex justify-between items-center font-bold text-lg">
                    <span>Total a Pagar</span>
                    <span>{formatMoney(totals.total)}</span>
                 </div>
              </div>

              <Button 
                className={`w-full font-medium py-6 rounded shadow-sm transition-colors ${
                  selectedQuotas.length > 0 
                    ? "bg-[#409bd6] hover:bg-[#358bc0] text-white" 
                    : "bg-gray-200 hover:bg-gray-300 text-gray-600"
                }`}
                disabled={selectedQuotas.length === 0}
                onClick={() => setShowPaymentModal(true)}
                data-testid="button-pay-now"
              >
                {selectedQuotas.length > 0 ? "Pagar Ahora" : "Continuar"}
              </Button>
              
              <StripeCheckout 
                isOpen={showPaymentModal}
                onClose={() => setShowPaymentModal(false)}
                amount={totals.total}
                requestId={requestId || ''}
              />

              {/* Promo Banner Side */}
              <div className="bg-white rounded-lg shadow-sm border border-gray-100 overflow-hidden">
                 <div className="relative h-32">
                    <img src={stockPromo} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/20"></div>
                 </div>
                 <div className="p-4">
                    <h4 className="text-[#005eb8] font-bold mb-2">En ella podrás seguir tu plan de pagos</h4>
                    <p className="text-sm text-gray-600">
                       y conocer toda la información de tu crédito de manera online y 24/7.
                    </p>
                    <a href="#" className="text-xs text-gray-500 underline mt-2 block">Conócela registrándote aquí.</a>
                 </div>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}
