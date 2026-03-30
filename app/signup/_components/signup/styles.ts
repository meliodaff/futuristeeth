export const signupInputStyles = `
  /* Placeholder - light grey */
  input::placeholder,
  select::placeholder {
    color: #9ca3af !important;
    opacity: 1 !important;
  }

  /* Firefox placeholder */
  input::-moz-placeholder,
  select::-moz-placeholder {
    color: #9ca3af !important;
    opacity: 1 !important;
  }

  /* Typed text - solid black */
  input,
  select {
    color: #000 !important;
  }

  /* Autofill fix (Chrome/Safari) */
  input:-webkit-autofill,
  input:-webkit-autofill:hover,
  input:-webkit-autofill:focus {
    -webkit-text-fill-color: #000 !important;
    box-shadow: 0 0 0px 1000px #fff inset !important;
  }
`;