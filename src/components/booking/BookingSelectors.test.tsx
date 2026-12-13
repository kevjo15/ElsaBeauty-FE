import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Service } from "@/services/api";
import type { Employee } from "@/services/api/types";
import ServiceSelector from "./ServiceSelector";
import EmployeeSelector from "./EmployeeSelector";

const services: Service[] = [
  {
    id: "service-1",
    name: "Ansiktsbehandling",
    description: "Lugn behandling",
    duration: "01:00:00",
    price: 950,
    imageUrl: "/service-1.webp",
  },
  {
    id: "service-2",
    name: "Massage",
    description: "Avslappnande massage",
    duration: "00:45:00",
    price: 750,
    imageUrl: "/service-2.webp",
  },
];

const employees: Employee[] = [
  { id: "employee-1", firstName: "Ada", lastName: "Lovelace", email: "ada@example.com" },
  { id: "employee-2", firstName: "Grace", lastName: "Hopper", email: "grace@example.com" },
];

const ServiceHarness = () => {
  const [selected, setSelected] = useState<Service | null>(null);
  return (
    <ServiceSelector
      services={services}
      selectedService={selected}
      onServiceChange={(id) => setSelected(services.find((service) => service.id === id) ?? null)}
      title="Välj behandling"
    />
  );
};

const EmployeeHarness = () => {
  const [selected, setSelected] = useState<Employee | null>(null);
  return (
    <EmployeeSelector
      employees={employees}
      selectedEmployee={selected}
      onEmployeeChange={setSelected}
      loading={false}
      title="Välj medarbetare"
    />
  );
};

describe("accessible booking selectors", () => {
  it("selects a service with native radio keyboard behavior and shows visible state", async () => {
    const user = userEvent.setup();
    render(<ServiceHarness />);

    const group = screen.getByRole("radiogroup", { name: "Välj behandling" });
    const first = within(group).getByRole("radio", { name: /Ansiktsbehandling/ });
    const second = within(group).getByRole("radio", { name: /Massage/ });

    await user.tab();
    expect(first).toHaveFocus();
    await user.keyboard(" ");
    expect(first).toBeChecked();
    expect(screen.getByText("Vald")).toBeInTheDocument();

    await user.keyboard("{ArrowRight}");
    expect(second).toHaveFocus();
    expect(second).toBeChecked();
    expect(first).not.toBeChecked();
  });

  it("supports both pointer and keyboard selection for employees", async () => {
    const user = userEvent.setup();
    render(<EmployeeHarness />);

    const group = screen.getByRole("radiogroup", { name: "Välj medarbetare" });
    const ada = within(group).getByRole("radio", { name: /Ada Lovelace/ });
    const grace = within(group).getByRole("radio", { name: /Grace Hopper/ });

    await user.click(ada);
    expect(ada).toBeChecked();

    grace.focus();
    await user.keyboard(" ");
    expect(grace).toBeChecked();
    expect(ada).not.toBeChecked();
  });

  it("announces employee loading without exposing the decorative spinner", () => {
    render(
      <EmployeeSelector
        employees={[]}
        selectedEmployee={null}
        onEmployeeChange={() => undefined}
        loading
        title="Välj medarbetare"
      />
    );

    expect(screen.getByRole("status")).toHaveTextContent("Laddar medarbetare");
  });
});
