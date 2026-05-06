import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { writeAuditLog } from "@/lib/data/auditLogs";
import {
  buildAppointmentStatusNotificationCopy,
  buildDoctorAppointmentNotificationMessage,
  writeAppointmentNotifications,
  writeRoleNotifications,
} from "@/lib/data/notifications";
import { sendAppointmentStatusEmail } from "@/lib/email/mailer";

const CLINIC_START = 10 * 60; // 10:00 AM
const CLINIC_END = 18 * 60; // 6:00 PM
const MAX_RESCHEDULE_DAYS = 30;
const ACTIVE_STATUSES = ["pending", "confirmed", "in_progress", "re_scheduled"];

const dayAliases: Record<string, string[]> = {
  sunday: ["sunday", "sun", "0"],
  monday: ["monday", "mon", "1"],
  tuesday: ["tuesday", "tue", "tues", "2"],
  wednesday: ["wednesday", "wed", "3"],
  thursday: ["thursday", "thu", "thur", "thurs", "4"],
  friday: ["friday", "fri", "5"],
  saturday: ["saturday", "sat", "6"],
};

type AppointmentRow = {
  appointment_id: string;
  display_id?: string | null;
  patient_id?: string | null;
  appointment_date: string;
  appointment_time: string;
  duration_minutes: number | null;
  status: string | null;
  type?: string | null;
};

type DoctorSchedule = {
  schedule_start?: string | null;
  schedule_end?: string | null;
  available_days?: string[] | null;
  slot_duration?: number | null;
};

const normalizeDay = (value: string) => value.trim().toLowerCase();

const parseTimeToMinutes = (value?: string | null) => {
  if (!value) return Number.NaN;
  const [hours, minutes] = value.slice(0, 5).split(":").map(Number);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return Number.NaN;
  return hours * 60 + minutes;
};

const formatMinutesAsTime = (totalMinutes: number) => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`;
};

const addDays = (dateStr: string, days: number) => {
  const date = new Date(`${dateStr}T00:00:00`);
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const isDoctorAvailableOnDate = (
  dateStr: string,
  availableDays?: string[] | null,
) => {
  if (!availableDays || availableDays.length === 0) return true;
  const dayName = normalizeDay(
    new Date(`${dateStr}T00:00:00`).toLocaleDateString("en-US", {
      weekday: "long",
    }),
  );
  return availableDays.some((day) =>
    dayAliases[dayName]?.includes(normalizeDay(String(day))),
  );
};

const getScheduleBounds = (schedule: DoctorSchedule) => {
  const rawStart = parseTimeToMinutes(schedule.schedule_start);
  const rawEnd = parseTimeToMinutes(schedule.schedule_end);
  const scheduleStart = Number.isFinite(rawStart) ? rawStart : CLINIC_START;
  const scheduleEnd = Number.isFinite(rawEnd) ? rawEnd : CLINIC_END;
  const effectiveStart = Math.max(scheduleStart, CLINIC_START);
  const effectiveEnd = Math.min(scheduleEnd, CLINIC_END);
  const slotStep = Number(schedule.slot_duration || 0) || 15;

  if (!Number.isFinite(effectiveStart) || !Number.isFinite(effectiveEnd)) {
    return null;
  }

  if (effectiveEnd <= effectiveStart) {
    return null;
  }

  return {
    scheduleStart: effectiveStart,
    scheduleEnd: effectiveEnd,
    slotStep,
  };
};

const hasOverlap = (
  intervals: { start: number; end: number; appointment_id: string }[],
  start: number,
  end: number,
  excludeId?: string,
) =>
  intervals.some((interval) => {
    if (excludeId && interval.appointment_id === excludeId) return false;
    return start < interval.end && end > interval.start;
  });

const getIntervals = (appointments: AppointmentRow[]) =>
  appointments
    .map((row) => {
      const start = parseTimeToMinutes(row.appointment_time);
      const duration = Number(row.duration_minutes || 0);
      const end = start + duration;
      return {
        appointment_id: row.appointment_id,
        start,
        end,
      };
    })
    .filter((interval) =>
      Number.isFinite(interval.start) && Number.isFinite(interval.end),
    );

export async function POST(request: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const appointmentId = String(body.appointment_id || "").trim();
    const newDurationMinutes = Number(body.duration_minutes);
    const source = String(body.source || "").trim() || "appointments_module";

    if (!appointmentId || !Number.isFinite(newDurationMinutes)) {
      return NextResponse.json(
        {
          error: "Missing required fields: appointment_id and duration_minutes.",
        },
        { status: 400 },
      );
    }

    if (newDurationMinutes <= 0) {
      return NextResponse.json(
        { error: "Duration must be a valid positive number." },
        { status: 400 },
      );
    }

    const { data: appointment, error: appointmentError } = await supabase
      .from("appointments")
      .select(
        "appointment_id,display_id,doctor_id,patient_id,appointment_date,appointment_time,duration_minutes,status,type",
      )
      .eq("appointment_id", appointmentId)
      .maybeSingle();

    if (appointmentError) {
      return NextResponse.json(
        { error: appointmentError.message },
        { status: 400 },
      );
    }

    if (!appointment) {
      return NextResponse.json(
        { error: "Appointment not found." },
        { status: 404 },
      );
    }

    const currentStatus = String(appointment.status || "").toLowerCase();
    if (["cancelled", "completed", "no_show"].includes(currentStatus)) {
      return NextResponse.json(
        { error: "This appointment can no longer be extended." },
        { status: 400 },
      );
    }

    if (Number(appointment.duration_minutes || 0) >= newDurationMinutes) {
      return NextResponse.json(
        { error: "New duration must be longer than the current duration." },
        { status: 400 },
      );
    }

    const [actorUserResult, doctorResult] = await Promise.all([
      supabase
        .from("users")
        .select("role")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("doctors")
        .select("schedule_start,schedule_end,available_days,slot_duration")
        .eq("doctor_id", appointment.doctor_id)
        .maybeSingle(),
    ]);

    const { data: actorUser } = actorUserResult;
    const { data: doctorSchedule, error: doctorError } = doctorResult;

    if (doctorError) {
      return NextResponse.json(
        { error: doctorError.message },
        { status: 400 },
      );
    }

    const scheduleBounds = getScheduleBounds(doctorSchedule || {});
    if (!scheduleBounds) {
      return NextResponse.json(
        { error: "Doctor schedule is not configured." },
        { status: 400 },
      );
    }

    const startMinutes = parseTimeToMinutes(appointment.appointment_time);
    if (!Number.isFinite(startMinutes)) {
      return NextResponse.json(
        { error: "Invalid appointment time." },
        { status: 400 },
      );
    }

    const newEndMinutes = startMinutes + newDurationMinutes;

    const appointmentsByDate = new Map<string, AppointmentRow[]>();

    const loadAppointmentsForDate = async (dateStr: string) => {
      if (appointmentsByDate.has(dateStr)) {
        return appointmentsByDate.get(dateStr) || [];
      }

      const { data, error } = await supabase
        .from("appointments")
        .select(
          "appointment_id,display_id,patient_id,appointment_date,appointment_time,duration_minutes,status,type",
        )
        .eq("doctor_id", appointment.doctor_id)
        .eq("appointment_date", dateStr)
        .in("status", ACTIVE_STATUSES);

      if (error) {
        throw new Error(error.message);
      }

      const rows = (data || []) as AppointmentRow[];
      appointmentsByDate.set(dateStr, rows);
      return rows;
    };

    const baseDate = appointment.appointment_date;
    const sameDayAppointments = await loadAppointmentsForDate(baseDate);

    const filteredSameDay = sameDayAppointments.filter(
      (row) => row.appointment_id !== appointmentId,
    );

    const appointmentBlock: AppointmentRow = {
      appointment_id: appointmentId,
      appointment_date: baseDate,
      appointment_time: formatMinutesAsTime(startMinutes),
      duration_minutes: newDurationMinutes,
      status: appointment.status,
    };

    appointmentsByDate.set(baseDate, [appointmentBlock, ...filteredSameDay]);

    const sortedAppointments = filteredSameDay
      .slice()
      .sort((a, b) => {
        const aStart = parseTimeToMinutes(a.appointment_time);
        const bStart = parseTimeToMinutes(b.appointment_time);
        return aStart - bStart;
      });

    const rescheduledAppointments: {
      appointment_id: string;
      display_id?: string | null;
      patient_id?: string | null;
      previous_status?: string | null;
      previous_date: string;
      previous_time: string;
      appointment_date: string;
      appointment_time: string;
      duration_minutes: number;
      type?: string | null;
    }[] = [];

    let cursorDate = baseDate;
    let cursorMinutes = newEndMinutes;

    const findSlotForAppointment = async (
      duration: number,
      earliestDate: string,
      earliestMinutes: number,
    ) => {
      for (let dayOffset = 0; dayOffset <= MAX_RESCHEDULE_DAYS; dayOffset += 1) {
        const dateStr = addDays(earliestDate, dayOffset);
        const dayStartMinutes =
          dayOffset === 0 ? earliestMinutes : scheduleBounds.scheduleStart;

        if (!isDoctorAvailableOnDate(dateStr, doctorSchedule?.available_days)) {
          continue;
        }

        const appointmentsForDate = await loadAppointmentsForDate(dateStr);
        const intervals = getIntervals(appointmentsForDate);

        for (
          let candidate = Math.max(dayStartMinutes, scheduleBounds.scheduleStart);
          candidate + duration <= scheduleBounds.scheduleEnd;
          candidate += scheduleBounds.slotStep
        ) {
          const candidateEnd = candidate + duration;
          if (!hasOverlap(intervals, candidate, candidateEnd)) {
            return { date: dateStr, startMinutes: candidate };
          }
        }
      }

      return null;
    };

    for (const row of sortedAppointments) {
      const originalDate = row.appointment_date;
      const originalStart = parseTimeToMinutes(row.appointment_time);
      const duration = Number(row.duration_minutes || 0);

      if (!Number.isFinite(originalStart) || duration <= 0) {
        continue;
      }

      const shouldMove =
        cursorDate > originalDate ||
        (cursorDate === originalDate && cursorMinutes > originalStart);

      if (!shouldMove) {
        continue;
      }

      const slot = await findSlotForAppointment(
        duration,
        cursorDate,
        cursorMinutes,
      );

      if (!slot) {
        return NextResponse.json(
          {
            error:
              "No available slots to auto-reschedule conflicting appointments within clinic hours.",
          },
          { status: 409 },
        );
      }

      const updatedTime = formatMinutesAsTime(slot.startMinutes);
      const previousDate = row.appointment_date;
      const previousTime = row.appointment_time;

      row.appointment_date = slot.date;
      row.appointment_time = updatedTime;

      const previousDayAppointments = appointmentsByDate.get(previousDate) || [];
      appointmentsByDate.set(
        previousDate,
        previousDayAppointments.filter(
          (item) => item.appointment_id !== row.appointment_id,
        ),
      );

      const nextDayAppointments = appointmentsByDate.get(slot.date) || [];
      appointmentsByDate.set(slot.date, [...nextDayAppointments, row]);

      rescheduledAppointments.push({
        appointment_id: row.appointment_id,
        display_id: row.display_id,
        patient_id: row.patient_id,
        previous_status: row.status,
        previous_date: previousDate,
        previous_time: previousTime,
        appointment_date: slot.date,
        appointment_time: updatedTime,
        duration_minutes: duration,
        type: row.type,
      });

      cursorDate = slot.date;
      cursorMinutes = slot.startMinutes + duration;
    }

    const { error: extendError } = await supabase
      .from("appointments")
      .update({ duration_minutes: newDurationMinutes })
      .eq("appointment_id", appointmentId);

    if (extendError) {
      return NextResponse.json({ error: extendError.message }, { status: 400 });
    }

    if (rescheduledAppointments.length > 0) {
      const nowIso = new Date().toISOString();
      const rescheduleReason =
        "Auto-rescheduled because the patient before you needed more time.";

      for (const item of rescheduledAppointments) {
        const { error: updateError } = await supabase
          .from("appointments")
          .update({
            appointment_date: item.appointment_date,
            appointment_time: item.appointment_time,
            status: "re_scheduled",
            rescheduled_by: user.id,
            rescheduled_at: nowIso,
            reschedule_reason: rescheduleReason,
          })
          .eq("appointment_id", item.appointment_id);

        if (updateError) {
          return NextResponse.json(
            { error: updateError.message },
            { status: 400 },
          );
        }
      }

      const { data: doctorRow } = appointment.doctor_id
        ? await supabase
            .from("doctors")
            .select("first_name,last_name")
            .eq("doctor_id", appointment.doctor_id)
            .maybeSingle()
        : { data: null };

      const doctorName = [doctorRow?.first_name, doctorRow?.last_name]
        .map((value) => String(value || "").trim())
        .filter(Boolean)
        .join(" ")
        .trim();

      const patientIds = Array.from(
        new Set(rescheduledAppointments.map((item) => item.patient_id).filter(Boolean)),
      ) as string[];

      const patientMap = new Map<string, { name: string; email: string }>();

      if (patientIds.length > 0) {
        const { data: patients } = await supabase
          .from("patients")
          .select("patient_id,first_name,last_name,email")
          .in("patient_id", patientIds);

        (patients || []).forEach((row) => {
          const name = [row.first_name, row.last_name]
            .map((value) => String(value || "").trim())
            .filter(Boolean)
            .join(" ")
            .trim();
          patientMap.set(String(row.patient_id), {
            name,
            email: String(row.email || "").trim(),
          });
        });
      }

      for (const item of rescheduledAppointments) {
        const patientInfo = item.patient_id
          ? patientMap.get(String(item.patient_id))
          : null;
        const patientName = patientInfo?.name || "";

        await writeAuditLog(supabase, {
          action: "appointment_rescheduled",
          entityType: "appointment",
          entityId: item.appointment_id,
          actorUserId: user.id,
          actorRole: actorUser?.role || null,
          patientId: item.patient_id || null,
          appointmentId: item.appointment_id,
          severity: "info",
          summary: "Appointment rescheduled",
          metadata: {
            previousAppointmentDate: item.previous_date,
            previousAppointmentTime: item.previous_time,
            nextAppointmentDate: item.appointment_date,
            nextAppointmentTime: item.appointment_time,
            durationMinutes: item.duration_minutes,
            rescheduleReason,
            source,
          },
        });

        const notificationCopy = buildAppointmentStatusNotificationCopy({
          appointmentId: item.appointment_id,
          appointmentDisplayId: item.display_id,
          previousStatus: String(item.previous_status || "confirmed"),
          nextStatus: "re_scheduled",
          patientName,
          appointmentDate: item.appointment_date,
          appointmentTime: item.appointment_time,
          appointmentType: item.type || undefined,
        });

        await writeAppointmentNotifications(supabase, {
          appointmentId: item.appointment_id,
          appointmentDisplayId: item.display_id,
          patientId: item.patient_id || null,
          doctorId: appointment.doctor_id || null,
          type: notificationCopy.type,
          title: notificationCopy.title,
          message: notificationCopy.message,
          patientTitle: "Appointment Rescheduled",
          patientMessage: "Your appointment has been rescheduled.",
          doctorTitle: "Appointment Rescheduled",
          doctorMessage: buildDoctorAppointmentNotificationMessage({
            appointmentId: item.appointment_id,
            appointmentDisplayId: item.display_id,
            nextStatus: "re_scheduled",
            patientName,
            appointmentDate: item.appointment_date,
            appointmentTime: item.appointment_time,
            appointmentType: item.type || undefined,
          }),
        });

        await writeRoleNotifications(supabase, {
          role: "receptionist",
          type: "general",
          title: "Appointment Rescheduled",
          message: notificationCopy.message,
          relatedId: item.appointment_id,
          relatedType: "appointment",
          excludeUserId: user.id,
        });

        if (patientInfo?.email) {
          await sendAppointmentStatusEmail({
            recipientEmail: patientInfo.email,
            patientName,
            appointmentDisplayId: item.display_id,
            appointmentId: item.appointment_id,
            previousStatus: String(item.previous_status || "confirmed"),
            nextStatus: "re_scheduled",
            appointmentDate: item.appointment_date,
            appointmentTime: item.appointment_time,
            appointmentType: item.type || undefined,
            doctorName,
            rescheduleReason,
          });
        }
      }
    }

    await writeAuditLog(supabase, {
      action: "appointment_extended",
      entityType: "appointment",
      entityId: appointmentId,
      actorUserId: user.id,
      actorRole: actorUser?.role || null,
      patientId: appointment.patient_id || null,
      appointmentId,
      severity: "info",
      summary: "Appointment extended",
      metadata: {
        appointmentDate: appointment.appointment_date,
        appointmentTime: appointment.appointment_time,
        previousDurationMinutes: appointment.duration_minutes,
        nextDurationMinutes: newDurationMinutes,
        rescheduledCount: rescheduledAppointments.length,
        source,
      },
    });

    revalidatePath("/doctor/appointment");
    revalidatePath("/receptionist/appointment");
    revalidatePath("/doctor/home");

    return NextResponse.json({
      success: true,
      appointment: {
        appointment_id: appointmentId,
        appointment_date: appointment.appointment_date,
        appointment_time: appointment.appointment_time,
        duration_minutes: newDurationMinutes,
      },
      rescheduled: rescheduledAppointments,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 },
    );
  }
}
