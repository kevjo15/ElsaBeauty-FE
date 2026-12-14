import React from "react";
import { type Service } from "@/services/api";
import { Clock } from "lucide-react";

interface ServiceSelectorProps {
  services: Service[];
  selectedService: Service | null;
  onServiceChange: (serviceId: string) => void;
  title: string;
}

// Hjälpfunktion för att formatera TimeSpan till minuter
const formatDuration = (duration: string): string => {
  const parts = duration.split(":");
  const hours = parseInt(parts[0]);
  const minutes = parseInt(parts[1]);
  if (hours > 0) {
    return `${hours} h ${minutes} min`;
  }
  return `${minutes} min`;
};

const ServiceSelector: React.FC<ServiceSelectorProps> = ({
  services,
  selectedService,
  onServiceChange,
  title,
}) => {
  return (
    <div className="card bg-base-100 shadow-xl">
      <div className="card-body items-center p-6">
        <h2 id="booking-service-title" className="card-title text-center text-2xl font-bold">
          {title}
        </h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Upptäck våra professionella skönhetsbehandlingar
        </p>
        <div className="space-y-4 w-full">
          <div
            role="radiogroup"
            aria-labelledby="booking-service-title"
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            {services.map((service) => {
              const isSelected = selectedService?.id === service.id;
              return (
                <label key={service.id} className="block cursor-pointer">
                  <input
                    type="radio"
                    name="booking-service"
                    value={service.id}
                    checked={isSelected}
                    onChange={() => onServiceChange(service.id)}
                    className="peer sr-only"
                  />
                  <div
                    className={`card h-full bg-base-200 shadow-md transition-all duration-200 ease-in-out peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
                      isSelected
                        ? "border-2 border-primary shadow-lg scale-[1.02]"
                        : "border border-base-300 hover:shadow-lg hover:scale-[1.01]"
                    }`}
                  >
                    {/* Bilden var 224 px hög, vilket gjorde varje kort till en egen skärm
                        att scrolla förbi när kliniken har sju behandlingar. */}
                    <figure className="h-40 w-full overflow-hidden">
                      <img
                        src={service.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    </figure>
                    <div className="card-body p-4">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="card-title text-lg">{service.name}</h3>
                        {isSelected && <span className="badge badge-primary">Vald</span>}
                      </div>
                      {/* Klippt till två rader så alla kort blir lika höga.
                          Olika långa beskrivningar gav ett ojämnt rutnät. */}
                      <p className="line-clamp-2 text-sm text-base-content">
                        {service.description}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="flex items-center">
                          <Clock className="mr-1 h-4 w-4" aria-hidden="true" />
                          {formatDuration(service.duration)}
                        </span>
                        <span className="font-bold text-primary">
                          {service.price} kr
                        </span>
                      </div>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ServiceSelector;
