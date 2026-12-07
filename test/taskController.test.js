require("dotenv").config();
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL; // point to the test database!
const prisma = require("../db/prisma");
const httpMocks = require("node-mocks-http");
const EventEmitter = require("events").EventEmitter;
const {
  index,
  show,
  create,
  update,
  deleteTask,
} = require("../controllers/taskController");
const waitForRouteHandlerCompletion = require("./waitForRouteHandlerCompletion");

// a few useful globals
let user1 = null;
let user2 = null;
let saveRes = null;
let saveData = null;
let saveTaskId = null;

beforeAll(async () => {
  // clear database
  await prisma.task.deleteMany(); // delete all tasks
  await prisma.user.deleteMany(); // delete all users
  user1 = await prisma.user.create({
    data: { name: "Bob", email: "bob@sample.com", hashedPassword: "nonsense" },
  });
  user2 = await prisma.user.create({
    data: {
      name: "Alice",
      email: "alice@sample.com",
      hashedPassword: "nonsense",
    },
  });
});

 it("14. cant create a task without a user id", async () => {
   const req = httpMocks.createRequest({
     method: "POST",
     body: { title: "first task" },
   });
   saveRes = httpMocks.createResponse({ eventEmitter: EventEmitter });
   expect.assertions(1);
   try {
     await waitForRouteHandlerCompletion(create, req, saveRes);
   } catch (e) {
     expect(e.name).toBe("TypeError");
   }
 });
 it ("15. cant create a task with bogus user id", async ()=>{
    const req = httpMocks.createRequest(
        {
            method:"POST",
            body:{title: "first task"},
        });
        req.user = {id:99};
        saveRes = httpMocks.createResponse({eventEmitter:EventEmitter});
        expect.assertions(1);
        try{
            await waitForRouteHandlerCompletion(create,req,saveRes);
        }catch(e){
            expect(e.name).toBe("PrismaClientKnownRequestError")
        }
 })
 it("16. create succeeds with a valid user", async () => {
   const req = httpMocks.createRequest({
     method: "POST",
     body: { title: "first task",isCompleted:false },
   });
   req.user = { id: user1.id };
   saveRes = httpMocks.createResponse({ eventEmitter: EventEmitter });
   await waitForRouteHandlerCompletion(create, req, saveRes);
   expect(saveRes.statusCode).toBe(201);
 });
 it ("17. Object returned from create has expected title", () =>{
    saveData= saveRes._getJSONData();
    expect(saveData.title).toBe("first task")
})
it ("18.object has right value for isCompleted",()=>{
    expect(saveData.isCompleted).toBe(false);
})
it("19. Object has no value for userID ",()=>{
    expect(saveData.userId).toBeUndefined();
})
afterAll(async () => {
  await prisma.$disconnect();
});