require("dotenv").config();
const request = require("supertest");
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
const prisma = require("../db/prisma");
let agent;
let saveRes;
const { app, server } = require("../app");

beforeAll(async () => {
  // clear database
  await prisma.task.deleteMany(); // delete all tasks
  await prisma.user.deleteMany(); // delete all users
  agent = request.agent(app);
});

describe("register a user ", () => {
  let saveRes = null; // we'll declare this out here, so that we can reference it in several tests
  it("46. it creates the user entry", async () => {
    const newUser = {
      name: "John Deere",
      email: "jdeere@example.com",
      password: "Pa$$word20",
    };
    saveRes = await agent.post("/api/users/register").send(newUser);
    expect(saveRes.status).toBe(201);
  });
   it("47. returns object with expected name", async () => {
     expect(saveRes.body.user.name).toBe("John Deere");
   });
    it("48. object includes csrfToken?", async () => {
        csrfToken=saveRes.body.csrfToken;  
        expect(csrfToken).toBeDefined();
    });
     it("49. can logon as new user", async () => {
       saveRes = await agent.post("/api/users/logon").send({email:"jdeere@example.com",password: "Pa$$word20",
       });
         csrfToken = saveRes.body.csrfToken;

       expect(saveRes.status).toBe(200);
     });
      it("50. verify you are logged in", async () => {
        saveRes = await agent.post("/api/users/tasks");
        expect(saveRes.status).not.toBe(401);
      });
       it("51. Verify you can log out", async () => {
         saveRes = await agent.post("/api/users/logoff").set("X-CSRF-TOKEN",csrfToken);
         expect(saveRes.status).toBe(200);
       });
        it("52. make sure youre logged out", async () => {
          saveRes = await agent.get("/api/tasks");
          expect(saveRes.status).toBe(401);
        });
});


afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});
