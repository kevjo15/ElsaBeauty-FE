import type { BookingResponse, Employee } from "@/services/api/types";

interface EmployeeAssignmentListProps {
  bookings: BookingResponse[];
  employees: Employee[];
  assigningId: string | null;
  serviceName: (serviceId: string) => string;
  formatTime: (startTime: string) => string;
  onAssign: (bookingId: string, employeeId: string) => void;
}

const EmployeeSelect = ({
  booking,
  employees,
  onAssign,
  id,
}: {
  booking: BookingResponse;
  employees: Employee[];
  onAssign: (bookingId: string, employeeId: string) => void;
  id: string;
}) => (
  <select
    id={id}
    className="select select-bordered select-sm w-full"
    value={booking.employeeId || ""}
    onChange={(event) => onAssign(booking.id, event.target.value)}
  >
    <option value="">Inte tilldelad</option>
    {employees.map((employee) => (
      <option key={employee.id} value={employee.id}>
        {employee.firstName || ""} {employee.lastName || ""} ({employee.email})
      </option>
    ))}
  </select>
);

const EmployeeAssignmentList = ({
  bookings,
  employees,
  assigningId,
  serviceName,
  formatTime,
  onAssign,
}: EmployeeAssignmentListProps) => (
  <>
    <div className="space-y-3 md:hidden">
      {bookings.map((booking) => {
        const selectId = `mobile-assignment-${booking.id}`;
        return (
          <article key={booking.id} className="rounded-lg border border-base-300 p-3">
            <h3 className="break-words font-medium">{serviceName(booking.serviceId)}</h3>
            <p className="mt-1 text-sm text-base-content/70">{formatTime(booking.startTime)}</p>
            <label className="label mt-2" htmlFor={selectId}>Medarbetare</label>
            <EmployeeSelect
              id={selectId}
              booking={booking}
              employees={employees}
              onAssign={onAssign}
            />
            {assigningId === booking.id && (
              <p role="status" className="mt-2 flex items-center gap-2 text-sm">
                <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                Tilldelar medarbetare...
              </p>
            )}
          </article>
        );
      })}
    </div>

    <div className="hidden overflow-x-auto md:block">
      <table className="table table-sm">
        <thead className="text-base-content">
          <tr>
            <th>Behandling</th>
            <th>Tid</th>
            <th>Medarbetare</th>
            <th><span className="sr-only">Status</span></th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((booking) => {
            const selectId = `desktop-assignment-${booking.id}`;
            return (
              <tr key={booking.id}>
                <td className="max-w-[200px] truncate">{serviceName(booking.serviceId)}</td>
                <td>{formatTime(booking.startTime)}</td>
                <td>
                  <label className="sr-only" htmlFor={selectId}>
                    Medarbetare för {serviceName(booking.serviceId)}
                  </label>
                  <EmployeeSelect
                    id={selectId}
                    booking={booking}
                    employees={employees}
                    onAssign={onAssign}
                  />
                </td>
                <td>
                  {assigningId === booking.id && (
                    <span role="status" className="inline-flex items-center gap-2 text-xs">
                      <span className="loading loading-spinner loading-xs" aria-hidden="true" />
                      <span className="sr-only">Tilldelar medarbetare...</span>
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </>
);

export default EmployeeAssignmentList;
