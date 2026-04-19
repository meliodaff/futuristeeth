import { getCurrentUser } from "@/app/actions/auth";
import Header from "./Header";

export default async function HeaderWrapper() {
  const user = await getCurrentUser();
  const receptionistName = user?.receptionists?.first_name || "Receptionist";
  const profileImage =
    user?.receptionists?.profile_photo_url ||
    user?.receptionists?.profile_image ||
    undefined;

  const today = new Date();
  const dateFormatted = today.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <Header
      receptionistName={receptionistName}
      dateFormatted={dateFormatted}
      profileImage={profileImage}
    />
  );
}