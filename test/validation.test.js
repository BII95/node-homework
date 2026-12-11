const { userSchema } = require("../validation/userSchema");
const { taskSchema, patchTaskSchema } = require("../validation/taskSchema");

describe("user object validation tests", () => {
  it("1. doesn't permit a trivial password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "password" },
      { abortEarly: false },
    );
    expect(
      error.details.find((d) => d.context.key == "password"),
    ).toBeDefined();
  });

  it("2. requires email be specified", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "", password: "Password123!" },
      { abortEarly: false },
    );
    expect(error.details.find((d) => d.context.key == "email")).toBeDefined();
  });

  it("3. reject invalid email", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "gth", password: "Password123!" },
      { abortEarly: false },
    );
    expect(error.details.find((d) => d.context.key == "email")).toBeDefined();
  });

  it("4. requires password", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "" },
      { abortEarly: false },
    );
    expect(
      error.details.find((d) => d.context.key == "password"),
    ).toBeDefined();
  });

  it("5. requires name", () => {
    const { error } = userSchema.validate(
      { name: "", email: "bob@sample.com", password: "Password123!" },
      { abortEarly: false },
    );
    expect(error.details.find((d) => d.context.key == "name")).toBeDefined();
  });

  it("6. name is not below the minimum character limit", () => {
    const tooShort = userSchema.validate(
      { name: "Bo", email: "bob@sample.com", password: "Password123!" },
      { abortEarly: false },
    );

    expect(
      tooShort.error.details.find((d) => d.context.key == "name"),
    ).toBeDefined();
  });

  it("6b. name is not above the maximum character limit", () => {
    const tooLong = userSchema.validate(
      {
        name: "B".repeat(40),
        email: "bob@sample.com",
        password: "Password123!",
      },
      { abortEarly: false },
    );

    expect(
      tooLong.error.details.find((d) => d.context.key == "name"),
    ).toBeDefined();
  });

  it("7. error is falsy for valid user", () => {
    const { error } = userSchema.validate(
      { name: "Bob", email: "bob@sample.com", password: "Password123!" },
      { abortEarly: false },
    );
    expect(error).toBeUndefined();
  });
});
describe("task schema validation tests", () => {
  it("8. task schema requires title", () => {
    const { error } = taskSchema.validate(
      { title: "", isCompleted: true, priority: "medium" },
      { abortEarly: false },
    );
      expect(
        error.details.find((detail) => detail.context.key == "title"),
      ).toBeDefined();
    
  });
  it("9. isCompleted value specified valid?", () => {
    const { error } = taskSchema.validate(
      { title: "Task X", isCompleted: true, priority: "medium" },
      { abortEarly: false },
    );
      expect(error).toBeUndefined();
  });
  it("10. default of false for isCompleted value when not provided but valid object", () => {
    const { error,value } = taskSchema.validate(
      { title: "task x",  priority: "medium" },
      { abortEarly: false },
    );
      expect(value.isCompleted).toBe(false);

  });
  it("11. isCompleted of true remains true after validation", () => {
    const { error,value } = taskSchema.validate(
      { title: "task x", isCompleted: true, priority: "medium" },
      { abortEarly: false },
    );
      expect(value.isCompleted).toBe(true);
  });
});
describe("patchTaskSchema validation tests",() =>{
    it("12. patchTaskSchema does not require title ",()=>{
        const{error}=patchTaskSchema.validate(
            {isCompleted:true},
            {abortEarly:false},
        )
    expect(error).toBeUndefined();
    })
    it("13. no provided value for isCompleted returns undefined", () => {
        const{error,value}=patchTaskSchema.validate(
            {title:"updated task"},
            {abortEarly:false},
        )
        expect(value.isCompleted).toBeUndefined()
    });

})
