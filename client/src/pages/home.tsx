import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import homeImage from "@assets/home.6be3b3510197861b_1765132289144.jpg";
import { storage, setCurrentRequestId } from "@/lib/storage";

const formSchema = z.object({
  rut: z.string().min(1, "El RUT es requerido"),
  website_url: z.string().optional(),
});

export default function Home() {
  const [, setLocation] = useLocation();
  const mountTime = useRef(Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      rut: "",
      website_url: "",
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    if (values.website_url) {
      console.log("Bot detected: Honeypot filled");
      return;
    }

    const timeElapsed = Date.now() - mountTime.current;
    if (timeElapsed < 2000) {
      console.log("Bot detected: Submitted too fast");
      return;
    }

    setIsSubmitting(true);
    
    try {
      const request = await storage.addRequest(values.rut);
      setCurrentRequestId(request.id);
      setLocation('/waiting');
    } catch (error: any) {
      console.error("Error submitting request:", error);
      const errorMessage = error?.message || "Error al procesar la solicitud. Intente nuevamente.";
      form.setError("rut", { 
        type: "manual", 
        message: errorMessage
      });
      setIsSubmitting(false);
    }
  }

  return (
    <div className="my-auto bg-white shadow-xl rounded-none md:rounded-lg overflow-hidden max-w-5xl w-full mx-4 flex flex-col md:flex-row min-h-[500px]">
      <div className="flex-1 p-8 md:p-16 flex flex-col justify-center">
        <div className="max-w-md mx-auto w-full">
          <h2 className="text-[#409bd6] text-2xl font-medium mb-2">
            Pagar es rápido y fácil
          </h2>
          <p className="text-gray-600 mb-8 text-sm">
            Ahora el pago de tu crédito es totalmente en línea.
          </p>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="rut"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-gray-500 text-xs font-bold uppercase tracking-wide">Rut</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="RUT" 
                        {...field} 
                        className="rounded-none border-gray-300 h-10 placeholder:text-gray-300"
                        data-testid="input-rut"
                        disabled={isSubmitting}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="website_url"
                render={({ field }) => (
                  <FormItem className="hidden absolute left-[-9999px]" aria-hidden="true">
                    <FormLabel>Website</FormLabel>
                    <FormControl>
                      <Input {...field} tabIndex={-1} autoComplete="off" />
                    </FormControl>
                  </FormItem>
                )}
              />

              <Button 
                type="submit" 
                className="w-full bg-[#409bd6] hover:bg-[#358bc0] text-white rounded-md py-6 text-md shadow-sm font-medium transition-all"
                data-testid="button-submit"
                disabled={isSubmitting}
              >
                {isSubmitting ? "Procesando..." : "Ir a Pagar"}
              </Button>
            </form>
          </Form>
        </div>
      </div>

      <div className="flex-1 relative bg-gray-100 hidden md:block">
        <img 
          src={homeImage} 
          alt="Couple paying online" 
          className="absolute inset-0 w-full h-full object-cover"
        />
      </div>
    </div>
  );
}
