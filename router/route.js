const express = require("express");
const {
  RegisterBlogger,
  FindAccForForgotPass,
  LoginBlogger,
  VerifyOTP,
  setNewPassword,
  getCitiesByState,
  getStates,
} = require("../controller/userController");
const { serveImage } = require("../controller/imageStore");
const router = express.Router();
// User routes
router.post("/BloggerRegi", RegisterBlogger);
router.post("/setNewPassword", setNewPassword);
router.post("/verifyedOTP", VerifyOTP);
router.post("/BloggerLogin", LoginBlogger);
router.get("/states", getStates);
router.get("/cities/:stateCode", getCitiesByState);
// Uploaded pictures
router.get("/images/:id", serveImage);
//find account for forgot password
router.post("/findAcountForForgotPass", FindAccForForgotPass);

module.exports = router;
