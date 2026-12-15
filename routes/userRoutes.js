const express = require("express");
const jwtMiddleware = require("../middleware/jwtMiddleware") 
const router = express.Router();
const userController = require("../controllers/userController");
router.post("/register",userController.register);
router.post("/logon",userController.logon);
router.post("/logoff",jwtMiddleware,userController.logoff);
router.post("/googleLogon", userController.googleLogon);
module.exports = router