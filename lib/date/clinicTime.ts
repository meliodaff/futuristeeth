const CLINIC_TIME_ZONE = "Asia/Manila";

type DateParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

const parseDateParts = (value: string): Pick<DateParts, "year" | "month" | "day"> | null => {
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);

  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }

  return { year, month, day };
};

const parseTimeParts = (value: string): Pick<DateParts, "hour" | "minute" | "second"> | null => {
  const [hourText, minuteText, secondText = "0"] = value.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);

  if (!Number.isFinite(hour) || !Number.isFinite(minute) || !Number.isFinite(second)) {
    return null;
  }

  return { hour, minute, second };
};

const getTimeZoneOffsetMillis = (date: Date, timeZone: string) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const value = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value || 0);

  const utcTimestamp = Date.UTC(
    value("year"),
    value("month") - 1,
    value("day"),
    value("hour"),
    value("minute"),
    value("second"),
  );

  return utcTimestamp - date.getTime();
};

export const getClinicDateTime = (
  appointmentDate?: string | null,
  appointmentTime?: string | null,
  timeZone: string = CLINIC_TIME_ZONE,
) => {
  if (!appointmentDate || !appointmentTime) {
    return null;
  }

  const dateParts = parseDateParts(appointmentDate);
  const timeParts = parseTimeParts(appointmentTime);

  if (!dateParts || !timeParts) {
    return null;
  }

  const utcGuess = new Date(
    Date.UTC(
      dateParts.year,
      dateParts.month - 1,
      dateParts.day,
      timeParts.hour,
      timeParts.minute,
      timeParts.second,
    ),
  );

  const offset = getTimeZoneOffsetMillis(utcGuess, timeZone);
  return new Date(utcGuess.getTime() - offset);
};

export const getClinicTimeZone = () => CLINIC_TIME_ZONE;
