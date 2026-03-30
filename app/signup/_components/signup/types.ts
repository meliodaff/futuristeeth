import { SignupFormData } from "@/app/actions/signup";

export type Step = "details" | "otp" | "success";

export type ErrorType = "otp" | "account" | "general" | "";

export interface FormState extends SignupFormData {
  confirmPassword: string;
  facebookLink: string;
}

export const INITIAL_FORM_STATE: FormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  dateOfBirth: "",
  gender: "",
  address: "",
  city: "",
  province: "",
  zipCode: "",
  facebookLink: "",
};