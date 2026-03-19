type AppointmentItem = {
  appointmentId: string;
  appointmentDate: string;
  appointmentTime: string;
  appointmentType: string;
  status: string;
  reason: string;
  receptionistNotes: string;
  durationMinutes: number | null;
};

type AppointmentsTabProps = {
  appointments: AppointmentItem[];
};

const formatDate = (value: string) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

const formatTime = (value: string) => {
  if (!value) return "-";

  const normalizedValue = value.length === 5 ? `${value}:00` : value;
  const date = new Date(`1970-01-01T${normalizedValue}`);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
};

const formatAppointmentType = (value: string) => {
  if (!value) return "-";

  return value
    .replace(/[_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((word) =>
      word
        ? `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`
        : "",
    )
    .join(" ");
};

const statusBadgeClass = (status: string) => {
  const lowered = status.toLowerCase();

  if (lowered.includes("completed"))
    return "bg-green-50 text-green-700 border-green-200";
  if (lowered.includes("confirmed") || lowered.includes("scheduled")) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (lowered.includes("cancel") || lowered.includes("no show")) {
    return "bg-red-50 text-red-700 border-red-200";
  }

  return "bg-slate-100 text-slate-700 border-slate-200";
};

export default function AppointmentsTab({
  appointments,
}: AppointmentsTabProps) {
  const total = appointments.length;
  const upcoming = appointments.filter((item) => {
    if (!item.appointmentDate) return false;
    const dt = new Date(
      `${item.appointmentDate}T${item.appointmentTime || "00:00:00"}`,
    );
    return !Number.isNaN(dt.getTime()) && dt.getTime() >= Date.now();
  }).length;
  const completed = appointments.filter((item) =>
    item.status.toLowerCase().includes("completed"),
  ).length;

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">Appointments</h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{total}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Upcoming
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {upcoming}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Completed
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">
            {completed}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-195">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Date
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Time
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Duration
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Reason
                </th>
              </tr>
            </thead>
            <tbody>
              {appointments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm text-slate-600"
                  >
                    No appointments found for this patient.
                  </td>
                </tr>
              ) : (
                appointments.map((item) => {
                  const notes = item.reason || item.receptionistNotes || "-";

                  return (
                    <tr
                      key={
                        item.appointmentId ||
                        `${item.appointmentDate}-${item.appointmentTime}`
                      }
                      className="border-b border-slate-100 last:border-b-0"
                    >
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {formatDate(item.appointmentDate)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {formatTime(item.appointmentTime)}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {formatAppointmentType(item.appointmentType)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadgeClass(item.status)}`}
                        >
                          {item.status || "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {item.durationMinutes
                          ? `${item.durationMinutes} min`
                          : "-"}
                      </td>
                      <td
                        className="px-4 py-3 text-sm text-slate-700 max-w-[320px] truncate"
                        title={notes}
                      >
                        {notes}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
