const nodemailer = require('nodemailer');
const randomstring = require('randomstring');
require('dotenv').config();

// Create a nodemailer transporter using environment variables
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.G_FROM,
    pass: process.env.G_PASS,
  },
});

// Generate OTP
function generateOTP() {
  return randomstring.generate({
    length: 6,
    charset: 'numeric'
  });
}

// Say at startup if Gmail refuses the login, instead of failing on the first OTP
transporter.verify().then(
  () => console.log("<<==-- Gmail login successful --==>>"),
  (error) => console.error("<<==-- Gmail login failed: check G_FROM and G_PASS in .env --==>>", error.message)
);

module.exports = { transporter, generateOTP };
