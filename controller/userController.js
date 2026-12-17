const { transporter, generateOTP } = require("./mailler/mailler");
const User = require("../DB connection/Models/UserModel");
const UserDetails = require("../DB connection/Models/userDetails");
const OTP = require("../DB connection/Models/otpModel");
const bcrypt = require("bcrypt");
const { HOME_PAGES } = require("../Authentication/Auth");
const State = require("../DB connection/Models/state");
const City = require("../DB connection/Models/city");
const jwt = require("jsonwebtoken");
const { PDFDocument, rgb, StandardFonts } = require("pdf-lib");

// Make user-supplied text safe inside email HTML
const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// The built-in PDF font has only basic Latin letters; others would throw an error
const pdfText = (value) => String(value ?? "").replace(/[^\x20-\x7E]/g, "?");

// Function to generate Terms and Conditions PDF
async function generateTermsAndConditionsPDF(user) {
  try {
    // Create a new PDF document
    const pdfDoc = await PDFDocument.create();

    // Load the built-in Helvetica font
    const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica);

    // A4 size dimensions in points (width, height)
    const page = pdfDoc.addPage([595.28, 841.89]); // A4: 595.28 x 841.89 points
    const { height, width } = page.getSize();

    // Set default font size and color
    const fontSize = 12;
    const color = rgb(0, 0, 0);

    // Define the vertical position starting point
    let yPos = height - 50;

    // Title: Terms and Conditions
    page.drawText("Terms and Conditions", {
      x: 50,
      y: yPos,
      size: 24, // Larger font size for title
      color: rgb(0.2, 0.4, 0.6), // Darker blue for the title
      font: helveticaFont,
    });

    // Move yPos down for the next section
    yPos -= 50;

    // User information section
    page.drawText(pdfText(`Name: ${user.firstName} ${user.lastName}`), {
      x: 50,
      y: yPos,
      size: 14,
      color: rgb(0, 0, 0),
      font: helveticaFont,
    });
    yPos -= 20; // Adjust space
    page.drawText(pdfText(`Email: ${user.email}`), {
      x: 50,
      y: yPos,
      size: 14,
      color: rgb(0, 0, 0),
      font: helveticaFont,
    });

    // Add a line separator
    yPos -= 20;
    page.drawLine({
      start: { x: 50, y: yPos },
      end: { x: width - 50, y: yPos },
      thickness: 1,
      color: rgb(0.5, 0.5, 0.5),
    });

    // Terms and Conditions content sections
    yPos -= 30;
    page.drawText("1. Introduction", {
      x: 50,
      y: yPos,
      size: 16,
      color: rgb(0.2, 0.4, 0.6),
      font: helveticaFont,
    });
    yPos -= 20;
    page.drawText(
      "This section covers the basic terms for using the Blogging Platform. By registering, you agree to the terms outlined below.",
      {
        x: 50,
        y: yPos,
        size: 12,
        color: rgb(0, 0, 0),
        font: helveticaFont,
        maxWidth: width - 100, // Ensures content doesn't overflow
      }
    );

    // Next section: Use of Service
    yPos -= 40;
    page.drawText("2. Use of Service", {
      x: 50,
      y: yPos,
      size: 16,
      color: rgb(0.2, 0.4, 0.6),
      font: helveticaFont,
    });
    yPos -= 20;
    page.drawText(
      "The Blogging Platform is for personal use only. You must not use it for illegal activities, harassment, or spamming.",
      {
        x: 50,
        y: yPos,
        size: 12,
        color: rgb(0, 0, 0),
        font: helveticaFont,
        maxWidth: width - 100,
      }
    );

    // Next section: User Responsibilities
    yPos -= 40;
    page.drawText("3. User Responsibilities", {
      x: 50,
      y: yPos,
      size: 16,
      color: rgb(0.2, 0.4, 0.6),
      font: helveticaFont,
    });
    yPos -= 20;
    page.drawText(
      "You are responsible for keeping your account information secure and for any actions taken using your account.",
      {
        x: 50,
        y: yPos,
        size: 12,
        color: rgb(0, 0, 0),
        font: helveticaFont,
        maxWidth: width - 100,
      }
    );

    // Next section: Termination
    yPos -= 40;
    page.drawText("4. Termination", {
      x: 50,
      y: yPos,
      size: 16,
      color: rgb(0.2, 0.4, 0.6),
      font: helveticaFont,
    });
    yPos -= 20;
    page.drawText(
      "We reserve the right to terminate your account if you violate any of the terms mentioned above.",
      {
        x: 50,
        y: yPos,
        size: 12,
        color: rgb(0, 0, 0),
        font: helveticaFont,
        maxWidth: width - 100,
      }
    );

    // Footer with generation date
    yPos -= 60;
    page.drawText(`Generated on: ${new Date().toLocaleDateString()}`, {
      x: 50,
      y: 50, // Footer at the bottom of the page
      size: 10,
      color: rgb(0.5, 0.5, 0.5),
      font: helveticaFont,
    });

    // Save the PDF document to a buffer
    const pdfBytes = await pdfDoc.save();

    return Buffer.from(pdfBytes);
  } catch (error) {
    console.error("Error generating PDF:", error);
    throw error;
  }
}

// Emails are stored in lower case. Returns "" unless the value is text, so a
// request cannot pass a MongoDB operator such as { "$ne": null } into a query.
const cleanEmail = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";

// Register Blogger function
const RegisterBlogger = async (req, res) => {
  const email = cleanEmail(req.body.email);
  const {
    firstName,
    lastName,
    stateCode,
    cityCode,
    zipCode,
    contact,
    termsAccepted,
  } = req.body;

  if (!termsAccepted) {
    return res
      .status(400)
      .json({
        error: "Please accept the terms and conditions before registering.",
      });
  }

  if (!email) {
    return res.status(400).json({ error: "Email is required" });
  }
  // Check before saving anything, so a bad form cannot leave a half-made account
  const fields = [firstName, lastName, stateCode, cityCode, zipCode, contact];
  if (!fields.every((value) => typeof value === "string" && value.trim())) {
    return res.status(400).json({ error: "Please fill in all fields" });
  }

  try {
    let existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        error: existingUser.password
          ? "Email already exists"
          : "This email has not finished sign-up. Use Forgot Password to get a new OTP.",
      });
    }

    // Look up the codes, and make sure the city belongs to the state
    const state = await State.findOne({ code: stateCode });
    const city = state && (await City.findOne({ code: cityCode, stateId: state._id }));
    if (!city) {
      return res.status(400).json({ error: "Please select a valid state and city" });
    }

    // Create a new user and user details
    const newUser = await User.create({ email }) /* role defaults to Blogger */;
    await UserDetails.create({
      userId: newUser.id,
      firstName,
      lastName,
      city: city.city,
      state: state.state,
      cityCode: city.code,
      stateCode: state.code,
      zipCode,
      contact,
    });

    // Generate OTP and save
    const otp = generateOTP();
    await OTP.create({
      userId: newUser.id,
      otp,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // OTP expires in 15 minutes
    });

    // Send OTP email
    const otpEmailTemplate = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px; background-color: #f9f9f9;">
      <h2 style="color: #4CAF50; text-align: center;">Welcome to Blogging Platform!</h2>
      <hr style="border-top: 1px solid #ddd;">
      <p>Dear <strong>${escapeHtml(firstName)} ${escapeHtml(lastName)}</strong>,</p>
      <p>Thank you for registering with us! We are thrilled to have you on board. To complete your registration, please use the following OTP (One-Time Password):</p>
      <div style="text-align: center; margin: 20px 0;">
        <span style="display: inline-block; background-color: #4CAF50; color: white; padding: 10px 20px; font-size: 24px; border-radius: 5px; letter-spacing: 2px;">${otp}</span>
      </div>
      <p style="color: #888;">This OTP is valid for the next <strong>15 minutes</strong>. Please make sure to complete your registration within this time period.</p>
      <p>If you did not initiate this registration or believe this email was sent in error, please ignore this message or contact our support team for assistance.</p>
      <hr style="border-top: 1px solid #ddd;">
      <p style="font-size: 14px; color: #888; text-align: center;">Best regards,<br>The Blogging Platform Team</p>
      <p style="font-size: 12px; color: #aaa; text-align: center;">&copy; ${new Date().getFullYear()} Blogging Platform. All rights reserved.</p>
    </div>
  `;

    // Send OTP email
    await transporter.sendMail({
      from: process.env.G_FROM,
      to: email,
      subject: "Complete Your Registration with OTP",
      html: otpEmailTemplate,
    });

    // Generate the Terms and Conditions PDF
    const pdfBuffer = await generateTermsAndConditionsPDF({
      firstName,
      lastName,
      email,
    });

    // Send terms and conditions email with PDF attachment
    const tcHtmlTemplate = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px; background-color: #f9f9f9;">
    <h2 style="color: #4CAF50; text-align: center;">Terms and Conditions - Blogging Platform</h2>
    <hr style="border-top: 1px solid #ddd;">
    <p>Dear <strong>${escapeHtml(firstName)} ${escapeHtml(lastName)}</strong>,</p>
    <p>Thank you for registering with Blogging Platform. Attached to this email, you will find the Terms and Conditions for using our services. Please review them carefully.</p>
    <p>If you have any questions or concerns, feel free to reach out to our support team at any time.</p>
    <p style="color: #888;">We appreciate your trust in our platform, and we are excited to have you as a part of our community.</p>
    <hr style="border-top: 1px solid #ddd;">
    <p style="font-size: 14px; color: #888; text-align: center;">Best regards,<br>The Blogging Platform Team</p>
    <p style="font-size: 12px; color: #aaa; text-align: center;">&copy; ${new Date().getFullYear()} Blogging Platform. All rights reserved.</p>
  </div>
    `;

    await transporter.sendMail({
      from: process.env.G_FROM,
      to: email,
      subject: "Terms and Conditions for Blogging Platform",
      html: tcHtmlTemplate,
      attachments: [
        {
          filename: "Terms_and_Conditions.pdf",
          content: pdfBuffer,
        },
      ],
    });

    return res.status(201).json({
      message:
        "Blogger registered successfully. Check your email for the OTP and Terms and Conditions.",
    });
  } catch (error) {
    console.error("Error registering user:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// Get all states, A to Z

const getStates = async (req, res) => {
  try {
    const states = await State.find().select("state code").sort("state");
    res.status(200).json(states);
  } catch (error) {
    console.error("Error fetching states:", error);
    res.status(500).json({ error: "Failed to fetch states" });
  }
};

// Get the cities of one state by its code, e.g. /cities/GJ

const getCitiesByState = async (req, res) => {
  try {
    const state = await State.findOne({ code: req.params.stateCode.toUpperCase() });
    if (!state) {
      return res.status(404).json({ error: "State not found" });
    }
    const cities = await City.find({ stateId: state._id }).select("city code").sort("city");
    res.status(200).json(cities);
  } catch (error) {
    console.error("Error fetching cities:", error);
    res.status(500).json({ error: "Failed to fetch cities" });
  }
};

// OTP verification
// Wrong guesses are counted per user, and requesting a new OTP does not reset the count.
// Held in memory, so it assumes a single server process.
const MAX_OTP_ATTEMPTS = 5;
const OTP_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const otpAttempts = new Map();

const VerifyOTP = async (req, res) => {
  const email = cleanEmail(req.body.email);
  const { otp } = req.body;

  // Text only: an object here would be read as a MongoDB operator
  if (!email || typeof otp !== "string") {
    return res.status(400).json({ error: "Email and OTP are required" });
  }

  try {
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ error: "Invalid OTP" });
    }

    // Count the attempt before checking it, so parallel requests cannot pass the limit
    const now = Date.now();
    let attempts = otpAttempts.get(user.id);
    if (!attempts || now > attempts.resetAt) {
      attempts = { count: 0, resetAt: now + OTP_ATTEMPT_WINDOW_MS };
      otpAttempts.set(user.id, attempts);
    }
    if (attempts.count >= MAX_OTP_ATTEMPTS) {
      return res
        .status(429)
        .json({ error: "Too many attempts. Please try again in 15 minutes." });
    }
    attempts.count += 1;

    const otpRecord = await OTP.findOne({
      userId: user.id,
      otp: otp.trim(),
    }).sort({ _id: -1 });
    if (!otpRecord) {
      return res.status(400).json({ error: "Invalid OTP" });
    }
    if (new Date() > otpRecord.expiresAt) {
      return res.status(400).json({ error: "Expired OTP" });
    }

    otpAttempts.delete(user.id);

    // Proof that the OTP was verified; setNewPassword requires it
    const resetToken = jwt.sign(
      { purpose: "password-reset", resetUserId: user.id, otpId: otpRecord.id },
      process.env.SECRET_KEY,
      { expiresIn: "15m" }
    );

    return res.status(200).json({
      message: "OTP verified successfully.",
      resetToken,
    });
  } catch (error) {
    console.error("Error verifying OTP:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// setNewPassword =-=->>>

const setNewPassword = async (req, res) => {
  const { resetToken, newPassword, confirmPassword } = req.body;

  if (typeof newPassword !== "string" || !newPassword) {
    return res.status(400).json({ error: "Password is required." });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: "Passwords do not match." });
  }

  let claims;
  try {
    claims = jwt.verify(resetToken, process.env.SECRET_KEY);
  } catch (error) {
    claims = null;
  }
  if (!claims || claims.purpose !== "password-reset") {
    return res
      .status(401)
      .json({ error: "Please verify your OTP again before setting a password." });
  }

  try {
    const userId = claims.resetUserId;
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Deleting the OTP makes the reset token single use
    const used = await OTP.deleteOne({ _id: claims.otpId, userId });
    if (!used.deletedCount) {
      return res
        .status(400)
        .json({ error: "This OTP was already used. Please request a new one." });
    }

    await User.updateOne({ _id: userId }, { password: hashedPassword });
    await OTP.deleteMany({ userId });

    return res.status(200).json({ message: "Password updated successfully!" });
  } catch (error) {
    console.error("Error updating password:", error);
    return res.status(500).json({ error: "Internal server error." });
  }
};

//find Account for forgot password
const FindAccForForgotPass = async (req, res) => {
  const email = cleanEmail(req.body.email);

  try {
    // Find the user with the provided email
    const user = await User.findOne({ email });

    // If user not found, return error
    if (!user) {
      return res.status(404).json({ error: "No account found with this email" });
    }

    // One OTP email per 30 seconds
    const recent = await OTP.exists({
      userId: user.id,
      createdAt: { $gt: new Date(Date.now() - 30 * 1000) },
    });
    if (recent) {
      return res.status(429).json({
        error: "An OTP was just sent. Please wait 30 seconds before asking for another.",
      });
    }

    // Generate OTP
    const otp = generateOTP();

    // Replace any earlier OTPs for this user
    await OTP.deleteMany({ userId: user.id });

    // Create OTP record in the database
    await OTP.create({
      userId: user.id, // Use user.id instead of newUser.id
      otp,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000), // OTP expires in 15 minutes
    });

    // HTML email template for OTP verification
    const htmlTemplate = `
  <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px; background-color: #f9f9f9;">
    <h2 style="color: #ff4d4d; text-align: center;">Password Reset Request</h2>
    <hr style="border-top: 1px solid #ddd;">
    <p>Hello <strong>${escapeHtml(user.email)}</strong>,</p>
    <p>We received a request to reset the password for your account.</p>
    <p>Please use the following OTP (One-Time Password) to reset your password:</p>
    <div style="text-align: center; margin: 20px 0;">
      <span style="display: inline-block; background-color: #ff4d4d; color: white; padding: 10px 20px; font-size: 24px; border-radius: 5px; letter-spacing: 2px;">${otp}</span>
    </div>
    <p style="color: #888;">This OTP is valid for the next <strong>15 minutes</strong>. Please make sure to reset your password within this time period.</p>
    <p>If you did not request a password reset, please disregard this email or contact our support team.</p>
    <hr style="border-top: 1px solid #ddd;">
    <p style="font-size: 14px; color: #888; text-align: center;">Best regards,<br>The Blogging Platform Team</p>
    <p style="font-size: 12px; color: #aaa; text-align: center;">&copy; ${new Date().getFullYear()} Blogging Platform. All rights reserved.</p>
  </div>
`;

    // Send the email
    try {
      await transporter.sendMail({
        from: process.env.G_FROM,
        to: email,
        subject: "Password Reset OTP - Blogging Platform",
        text: `Your OTP is ${otp}. It is valid for 15 minutes.`,
        html: htmlTemplate,
      });
    } catch (error) {
      console.error("OTP email failed:", error.message);
      await OTP.deleteMany({ userId: user.id }); // allow trying again at once
      return res
        .status(502)
        .json({ error: "The OTP email could not be sent. Please try again." });
    }

    // Return success response
    return res
      .status(200)
      .json({ message: "OTP sent to your email successfully." });
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ error: "Something went wrong. Please try again later." });
  }
};

// login
const LoginBlogger = async (req, res) => {
  const email = cleanEmail(req.body.email);
  const { password } = req.body;

  try {
    // Find user by email
    const user = await User.findOne({ email });

    // Check if the user exists
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    // Accounts that never finished sign-up have no password yet
    if (typeof password !== "string" || !user.password) {
      return res.status(401).json({ error: "Invalid password" });
    }

    // Validate the password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Invalid password" });
    }

    if (user.status === "Inactive") {
      return res.status(403).json({ error: "Your account is inactive" });
    }

    // Generate JWT token based on the user role
    let token;
    if (user.role_id === 2) {
      // Blogger role
      token = jwt.sign(
        { userId: user.id, role: "Blogger" },
        process.env.BLOGGER_SECRET_KEY,
        { expiresIn: "1d" }
      );
    } else if (user.role_id === 1) {
      // Admin role
      token = jwt.sign(
        { userId: user.id, role: "Admin" },
        process.env.ADMIN_SECRET_KEY,
        { expiresIn: "1d" }
      );
    } else {
      return res.status(401).json({ error: "Unauthorized user role" });
    }

    // Set the JWT token in a cookie (with options for security)
    res.cookie("authToken", token, {
      httpOnly: false, // Allow JavaScript access (for development only)
      secure: false,   // Set to true when using HTTPS
      sameSite: 'Lax', // Prevent CSRF issues
      maxAge: 86400000 // 1 day
  });
    // Return the token and success message
    return res.status(200).json({ token, redirect: HOME_PAGES[user.role_id] });
  } catch (error) {
    console.error("Error during login:", error);
    return res
      .status(500)
      .json({ error: "Server error, please try again later." });
  }
};

// logout function

const logoutBlogger = (req, res) => {
  res.clearCookie("authToken"); // Clear the cookie
  res.status(200).json({ message: "Logged out successfully" });
};

module.exports = {
  RegisterBlogger,
  VerifyOTP,
  FindAccForForgotPass,
  LoginBlogger,
  setNewPassword,
  getCitiesByState,
  getStates,
  logoutBlogger,
};
