import { describe, expect, it } from "vitest"
import type { RJSFValidationError } from "@rjsf/utils"
import { transformProjectFormErrors } from "./formErrors"

describe("transformProjectFormErrors", () => {
  it("rewrites required messages in plain words", () => {
    const errors: RJSFValidationError[] = [
      { name: "required", property: ".title", message: "must have required property 'Project Title'", stack: "" }
    ]
    expect(transformProjectFormErrors(errors)[0].message).toBe("This field is required.")
  })

  it("gives an example for email format errors", () => {
    const errors: RJSFValidationError[] = [
      { name: "format", property: ".email", message: 'must match format "email"', params: { format: "email" }, stack: "" }
    ]
    expect(transformProjectFormErrors(errors)[0].message).toContain("name@example.gov")
  })

  it("leaves other messages alone", () => {
    const errors: RJSFValidationError[] = [{ name: "enum", property: ".x", message: "pick one", stack: "" }]
    expect(transformProjectFormErrors(errors)[0].message).toBe("pick one")
  })
})
