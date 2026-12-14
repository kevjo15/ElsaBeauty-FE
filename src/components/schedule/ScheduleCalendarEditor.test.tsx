import { configure, getConfig, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Filens tester ligger nära 1000 ms — testing-librarys standardgräns — redan i
// en tyst körning, eftersom varje test renderar en hel månadskalender och
// väntar in två asynkrona laddningar. Under full parallell last räcker inte
// marginalen: två fulla körningar var oense om samma test, och den som föll
// hann inte fram till renderingen innan gränsen nåddes. Samma resonemang som
// redan står bakom testTimeout i vitest.config.ts — gränsen ska spegla koden,
// inte maskinlasten.
//
// Höjningen är medvetet inte gjord i src/test/setup.ts. Den globala höjningen
// är förbjuden där, eftersom waitFor spolar fram den virtuella klockan i
// tester som kör fake timers med shouldAdvanceTime. Den här filen har inga
// fake timers, bara vi.setSystemTime, så skälet gäller inte här — men värdet
// återställs ändå efter varje test, så att en framtida `isolate: false` inte
// kan låta det läcka till den fil kommentaren skyddar.
const defaultAsyncUtilTimeout = getConfig().asyncUtilTimeout;

const mocks = vi.hoisted(() => ({
  getWorkDays: vi.fn(),
  setWorkDays: vi.fn(),
  generateWorkDays: vi.fn(),
  getEmployeeSchedule: vi.fn(),
}));

vi.mock("@/services/api/workDayAPI", () => ({
  getWorkDays: mocks.getWorkDays,
  setWorkDays: mocks.setWorkDays,
  generateWorkDays: mocks.generateWorkDays,
}));
vi.mock("@/services/api/scheduleAPI", () => ({
  getEmployeeSchedule: mocks.getEmployeeSchedule,
}));

import ScheduleCalendarEditor from "./ScheduleCalendarEditor";
import type { ScheduledWorkDay } from "@/services/api/types";

/** En dag på salongen man arbetar i. Servern säger vilket, aldrig klienten. */
const dayHere = (date: string): ScheduledWorkDay => ({
  date,
  startTime: "09:00:00",
  endTime: "17:00:00",
  locationName: "Huvudsalong",
  isAtCurrentLocation: true,
});

/** Samma person, samma datum, men inlagd på en annan salong. */
const dayElsewhere = (date: string, locationName: string): ScheduledWorkDay => ({
  ...dayHere(date),
  locationName,
  isAtCurrentLocation: false,
});

describe("editing working time in a month calendar", () => {
  beforeEach(() => {
    configure({ asyncUtilTimeout: 5000 });
    vi.clearAllMocks();
    vi.setSystemTime(new Date(2026, 8, 15));
    mocks.getWorkDays.mockResolvedValue([]);
    mocks.setWorkDays.mockResolvedValue(undefined);
    mocks.generateWorkDays.mockResolvedValue(undefined);
    mocks.getEmployeeSchedule.mockResolvedValue([
      { dayOfWeek: 2, startTime: "10:00:00", endTime: "16:00:00" },
    ]);
  });

  afterEach(() => {
    configure({ asyncUtilTimeout: defaultAsyncUtilTimeout });
  });

  /**
   * Kärnan i omgörningen: en enskild dag ändras där man ser den, i stället för
   * att man bläddrar förbi sex kort för att nå det sjunde.
   */
  it("saves a single day from the day it was clicked", async () => {
    const user = userEvent.setup();
    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    // Ankarna behövs: utan dem matchar mönstret även 18 och 28 september.
    const tuesday = await screen.findByRole("gridcell", {
      name: /^8 september 2026, ingen arbetstid$/,
    });
    await user.click(tuesday);

    // Förslaget kommer från mallens tisdag, men dagen är inte aktiv förrän
    // någon säger det.
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox", { name: /tisdag 8 september/i }));
    await user.click(within(dialog).getByRole("button", { name: "Spara dagen" }));

    await waitFor(() => expect(mocks.setWorkDays).toHaveBeenCalledTimes(1));

    const [, request] = mocks.setWorkDays.mock.calls[0];
    expect(request.from).toBe("2026-09-08");
    expect(request.to).toBe("2026-09-08");
    expect(request.workDays).toHaveLength(1);
    expect(request.workDays[0]).toMatchObject({
      date: "2026-09-08",
      startTime: "10:00:00",
      endTime: "16:00:00",
    });
  });

  /**
   * Mallen gör grovjobbet och hör inte ihop med redigeringsytan. Perioden räknas
   * i månader nu, eftersom kalendern visar en månad.
   */
  it("fills forward from the template in whole months", async () => {
    const user = userEvent.setup();
    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    await screen.findByRole("button", { name: /Fyll schemat från mallen/ });
    await user.selectOptions(screen.getByLabelText("Hur långt fram"), "3");
    await user.click(screen.getByRole("button", { name: /Fyll schemat från mallen/ }));

    await waitFor(() => expect(mocks.generateWorkDays).toHaveBeenCalledTimes(1));

    const [, request] = mocks.generateWorkDays.mock.calls[0];
    expect(request.from).toBe("2026-09-01");
    expect(request.to).toBe("2026-11-30");
  });

  /**
   * Utan mall finns inget att fylla ifrån. Knappen ska inte gå att trycka på och
   * sedan misslyckas — den ska säga varför.
   */
  it("cannot fill before a template exists, and says so", async () => {
    mocks.getEmployeeSchedule.mockResolvedValue([]);

    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Fyll schemat från mallen/ })).toBeDisabled()
    );
    expect(screen.getByText(/Ingen veckomall finns ännu/)).toBeVisible();
  });

  it("shows how much of the month is covered", async () => {
    mocks.getWorkDays.mockResolvedValue([
      dayHere("2026-09-01"),
      dayHere("2026-09-02"),
    ]);

    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    expect(await screen.findByText(/2 dagar med arbetstid i september/)).toBeVisible();
  });

  /**
   * Att fylla ersätter hela perioden. När enskilda dagar är arbetssättet är
   * handredigerade dagar det normala, så en tyst överskrivning förstör riktigt
   * arbete. Den här bekräftelsen fanns i veckovyn och försvann i omgörningen.
   */
  it("never replaces existing days without saying how many", async () => {
    const user = userEvent.setup();
    mocks.getWorkDays.mockResolvedValue([
      dayHere("2026-09-01"),
      dayHere("2026-09-02"),
    ]);

    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    await screen.findByRole("button", { name: /Fyll schemat från mallen/ });
    await user.click(screen.getByRole("button", { name: /Fyll schemat från mallen/ }));

    expect(await screen.findByText(/Ersätt befintliga arbetsdagar\?/)).toBeVisible();
    // Statusraden säger också "2 dagar med arbetstid i september", så matchningen
    // måste peka på varningens formulering.
    expect(screen.getByText(/Perioden har 2 dagar/)).toBeVisible();
    expect(mocks.generateWorkDays).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /Ersätt 2 dagar/ }));
    await waitFor(() => expect(mocks.generateWorkDays).toHaveBeenCalledTimes(1));
  });

  it("fills straight away when the period is empty", async () => {
    const user = userEvent.setup();
    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    await screen.findByRole("button", { name: /Fyll schemat från mallen/ });
    await user.click(screen.getByRole("button", { name: /Fyll schemat från mallen/ }));

    await waitFor(() => expect(mocks.generateWorkDays).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/Ersätt befintliga arbetsdagar/)).not.toBeInTheDocument();
  });

  /**
   * Panelen visade ett datum medan kalendern inte sa vilket. Utan markering
   * går det inte att se vilken dag man håller på att ändra.
   */
  it("marks the day being edited in the calendar", async () => {
    const user = userEvent.setup();
    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    const tuesday = await screen.findByRole("gridcell", {
      name: /^8 september 2026, ingen arbetstid$/,
    });
    await user.click(tuesday);

    await waitFor(() =>
      expect(
        screen.getByRole("gridcell", { name: /^8 september 2026, ingen arbetstid$/ })
      ).toHaveAttribute("aria-selected", "true")
    );
  });

  /**
   * Personen har högst en arbetsdag per datum. En dag på en annan salong syntes
   * därför som en dag här, och den som schemalade flyttade den utan att veta om
   * det — den andra salongen upptäckte det först när kunden stod där.
   */
  it("says which salon a day belongs to when it is not this one", async () => {
    mocks.getWorkDays.mockResolvedValue([dayElsewhere("2026-09-08", "Majorna")]);

    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    expect(
      await screen.findByRole("gridcell", { name: /^8 september 2026, arbetar på Majorna$/ })
    ).toBeInTheDocument();
    expect(screen.getByText(/inlagda på Majorna, inte här/)).toBeVisible();
  });

  /**
   * Dagsräkningen svarar på "hur mycket av månaden är täckt här". En dag på en
   * annan salong täcker ingenting här.
   */
  it("does not count another salon's day as covered here", async () => {
    mocks.getWorkDays.mockResolvedValue([
      dayHere("2026-09-01"),
      dayElsewhere("2026-09-02", "Majorna"),
    ]);

    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    expect(await screen.findByText(/1 dagar med arbetstid i september/)).toBeVisible();
  });

  /**
   * Att spara flyttar dagen hit. Det ska stå innan man sparar, inte upptäckas
   * efteråt av salongen som blev av med henne.
   */
  it("warns before moving a day away from the other salon", async () => {
    const user = userEvent.setup();
    mocks.getWorkDays.mockResolvedValue([dayElsewhere("2026-09-08", "Majorna")]);

    render(<ScheduleCalendarEditor employeeId="employee-1" />);

    await user.click(
      await screen.findByRole("gridcell", { name: /^8 september 2026, arbetar på Majorna$/ })
    );

    expect(await screen.findByText(/Dagen är inlagd på Majorna/)).toBeVisible();
  });
});
