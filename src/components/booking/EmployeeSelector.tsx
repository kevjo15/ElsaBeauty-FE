import React from "react";
import type { Employee } from "@/services/api/types";
import { User } from "lucide-react";

interface EmployeeSelectorProps {
  employees: Employee[];
  selectedEmployee: Employee | null;
  onEmployeeChange: (employee: Employee) => void;
  loading: boolean;
  title: string;
}

const EmployeeSelector: React.FC<EmployeeSelectorProps> = ({
  employees,
  selectedEmployee,
  onEmployeeChange,
  loading,
  title,
}) => {
  if (loading) {
    return (
      <div className="card bg-base-100 shadow-xl">
        <div className="card-body items-center p-6">
          <div role="status" className="flex items-center gap-3">
            <span className="loading loading-spinner loading-lg" aria-hidden="true" />
            <span className="sr-only">Laddar medarbetare</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="card bg-base-100 shadow-xl">
      <div className="card-body items-center p-6">
        <h2 id="booking-employee-title" className="card-title text-center text-2xl font-bold">
          {title}
        </h2>
        <p className="text-sm text-gray-500 text-center mb-6">
          Välj vilken medarbetare du vill boka hos
        </p>
        {employees.length === 0 && (
          <p className="text-sm text-base-content/70">Inga medarbetare tillgängliga just nu.</p>
        )}
        <div
          role="radiogroup"
          aria-labelledby="booking-employee-title"
          className="grid w-full grid-cols-1 gap-4 md:grid-cols-2"
        >
          {employees.map((emp) => {
            const name = [emp.firstName, emp.lastName].filter(Boolean).join(" ") || emp.email;
            const isSelected = selectedEmployee?.id === emp.id;
            return (
              <label key={emp.id} className="block cursor-pointer">
                <input
                  type="radio"
                  name="booking-employee"
                  value={emp.id}
                  checked={isSelected}
                  onChange={() => onEmployeeChange(emp)}
                  className="peer sr-only"
                />
                <div
                  className={`card h-full bg-base-200 shadow-md transition-all duration-200 ease-in-out peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${
                    isSelected
                      ? "border-2 border-primary shadow-lg scale-[1.02]"
                      : "border border-base-300 hover:shadow-lg hover:scale-[1.01]"
                  }`}
                >
                  <div className="card-body flex-row items-center gap-4 p-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <User className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <p className="min-w-0 flex-1 font-semibold">{name}</p>
                    {isSelected && <span className="badge badge-primary">Vald</span>}
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default EmployeeSelector;
