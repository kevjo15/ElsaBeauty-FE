import { useRef, useState, type KeyboardEvent } from "react";
import type { Service } from "@/services/api/types";
import ScheduleCalendarEditor from "./ScheduleCalendarEditor";
import ScheduleEditor from "./ScheduleEditor";
import EligibilityEditor from "./EligibilityEditor";
import AbsenceEditor from "./AbsenceEditor";

type StaffTab = "week" | "template" | "services" | "absence";

const TABS: { id: StaffTab; label: string }[] = [
  { id: "week", label: "Arbetstid" },
  { id: "template", label: "Veckomall" },
  { id: "services", label: "Tjänster" },
  { id: "absence", label: "Frånvaro" },
];

interface ScheduleSectionProps {
  employeeId: string;
  services?: Service[];
}

const ScheduleSection = ({ employeeId, services }: ScheduleSectionProps) => {
  const [tab, setTab] = useState<StaffTab>("week");
  const tabRefs = useRef<Partial<Record<StaffTab, HTMLButtonElement | null>>>({});
  const availableTabs = services ? TABS : TABS.filter((item) => item.id !== "services");

  const selectTab = (nextTab: StaffTab) => {
    setTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, current: StaffTab) => {
    const currentIndex = availableTabs.findIndex((item) => item.id === current);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % availableTabs.length;
    if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + availableTabs.length) % availableTabs.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = availableTabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    selectTab(availableTabs[nextIndex].id);
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Hantera medarbetarens tillgänglighet"
        className="tabs tabs-bordered mb-6 max-w-full overflow-x-auto"
      >
        {availableTabs.map((item) => (
          <button
            key={item.id}
            ref={(element) => {
              tabRefs.current[item.id] = element;
            }}
            id={`staff-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            aria-controls={`staff-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            className={`tab whitespace-nowrap ${tab === item.id ? "tab-active font-semibold" : "!text-base-content"}`}
            onClick={() => setTab(item.id)}
            onKeyDown={(event) => handleTabKeyDown(event, item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Texten beskrev tidigare veckorutnätet, där man ändrade sju dagar och
          sparade allt på en gång. Sedan arbetstiden redigeras en dag i taget
          stämde den inte längre — den förklarar nu hur delarna hänger ihop
          i stället. */}
      <p className="mb-4 text-sm text-base-content/70">
        Veckomallen säger hur en vanlig vecka ser ut. Under Arbetstid fyller du
        kalendern från mallen och ändrar sedan enskilda dagar. Hela lediga dagar
        lägger du in under Frånvaro.
      </p>

      <section
        id={`staff-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`staff-tab-${tab}`}
        tabIndex={0}
        className="focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 rounded-lg"
      >
        {tab === "week" && (
          <ScheduleCalendarEditor
            employeeId={employeeId}
            onSwitchToTemplate={() => setTab("template")}
          />
        )}

        {tab === "template" && (
          <div>
            <p className="mb-4 text-sm text-base-content/70">
              Standardschemat används när kommande veckor fylls från mall. Raster kopieras
              tillsammans med arbetstiderna.
            </p>
            <ScheduleEditor employeeId={employeeId} />
          </div>
        )}

        {tab === "services" && services && (
          <EligibilityEditor employeeId={employeeId} services={services} />
        )}

        {tab === "absence" && <AbsenceEditor employeeId={employeeId} />}
      </section>
    </div>
  );
};

export default ScheduleSection;
