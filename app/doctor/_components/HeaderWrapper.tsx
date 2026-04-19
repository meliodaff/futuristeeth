import { getCurrentUser } from "@/app/actions/auth";
import Header from "./Header";

export default async function HeaderWrapper() {
  const user = await getCurrentUser();
  const doctorName = user?.doctors?.last_name || "Doctor";
  const profileImage =
    user?.doctors?.profile_photo_url || user?.doctors?.profile_image || undefined;

  const today = new Date();
  const dayName = today.toLocaleDateString("en-US", { weekday: "long" });
  const dateFormatted = today.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <Header
      doctorName={doctorName}
      dayName={dayName}
      dateFormatted={dateFormatted}
      profileImage={profileImage}
    />
  );
}
