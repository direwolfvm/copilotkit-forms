import type { RJSFValidationError } from "@rjsf/utils"

/**
 * Rewrites schema validation messages into the PIC Design System's plain wording:
 * say what to do, never "invalid" or raw schema terms.
 */
export function transformProjectFormErrors(errors: RJSFValidationError[]): RJSFValidationError[] {
  return errors.map((error) => {
    switch (error.name) {
      case "required":
        return { ...error, message: "This field is required." }
      case "format":
        if (error.params?.format === "email") {
          return { ...error, message: "Enter an email address, like name@example.gov." }
        }
        return { ...error, message: "Check the format of this entry." }
      case "type":
        return { ...error, message: "Enter a value of the expected kind (for example, a number)." }
      case "minLength":
        return { ...error, message: "This field is required." }
      case "pattern":
        return { ...error, message: "Check the format of this entry." }
      default:
        return error
    }
  })
}
