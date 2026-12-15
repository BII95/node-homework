const { userSchema } = require("../validation/userSchema");
const { randomUUID } = require("crypto");
const { StatusCodes } = require("http-status-codes");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const prisma = require("../db/prisma");

const { OAuth2Client } = require("google-auth-library");
const { randomBytes } = require("crypto");

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
);

const cookieFlags = (req) => {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production", // only when HTTPS is available
    sameSite: "Strict",
  };
};

const setJwtCookie = (req, res, user) => {
  // Sign JWT
  const payload = { id: user.id, csrfToken: randomUUID() };
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" }); // 1 hour expiration
  // Set cookie.  Note that the cookie flags have to be different in production and in test.
  res.cookie("jwt", token, { ...cookieFlags(req), maxAge: 3600000 }); // 1 hour expiration
  return payload.csrfToken; // this is needed in the body returned by logon() or register()
};

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function comparePassword(inputPassword, storedHash) {
  const [savedSalt, savedHash] = storedHash.split(":");
  const hashToCheck = crypto
    .scryptSync(inputPassword, savedSalt, 64)
    .toString("hex");
  return crypto.timingSafeEqual(
    Buffer.from(hashToCheck, "hex"),
    Buffer.from(savedHash, "hex"),
  );
}

async function googleLogon(req, res, next) {
  try {
    const { authorizationCode } = req.body;

    if (!authorizationCode) {
      return res.status(400).json({
        message: "Authorization code is required.",
      });
    }

    // Exchange authorization code for Google tokens
    const { tokens } = await googleClient.getToken(authorizationCode);

    // Verify Google's ID token
    const ticket = await googleClient.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();

    const { email, name, email_verified } = payload;

    if (!email || !email_verified) {
      return res.status(401).json({
        message: "Google account email is not verified.",
      });
    }

    // Check whether this user already exists
    let user = await prisma.user.findUnique({
      where: { email },
    });

    // Create a new user if one doesn't exist
    if (!user) {
      user = await prisma.user.create({
        data: {
          email,
          name,
          hashedPassword: randomBytes(32).toString("hex"),
        },
      });
    }

    // Create your application's JWT session and CSRF token
    const result = setJwtCookie(req, res, user);

    return res.status(200).json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      csrfToken: result.csrfToken,
    });
  } catch (error) {
    next(error);
  }
}



async function register(req, res, next) {
    let isPerson = false;
    if (req.body.recaptchaToken) {
      const token = req.body.recaptchaToken;
      const params = new URLSearchParams();
      params.append("secret", process.env.RECAPTCHA_SECRET);
      params.append("response", token);
      params.append("remoteip", req.ip);
      const response = await fetch(
        // might throw an error that would cause a 500 from the error handler
        "https://www.google.com/recaptcha/api/siteverify",
        {
          method: "POST",
          body: params.toString(),
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
          },
        },
      );
      const data = await response.json();
      if (data.success) isPerson = true;
      delete req.body.recaptchaToken;
    } else if (
      process.env.RECAPTCHA_BYPASS &&
      req.get("X-Recaptcha-Test") === process.env.RECAPTCHA_BYPASS
    ) {
      // might be a test environment
      isPerson = true;
    }
    if (!isPerson) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json({
          message: "Bot verification failed. Please complete the reCAPTCHA.",
        });
    }
  if (!req.body) req.body = {};
  const { error, value } = userSchema.validate(req.body, { abortEarly: false });
  if (error) {
    return res.status(400).json({ message: error.details });
  }
  value.hashedPassword = hashPassword(value.password);
  delete value.password;

  const { email, name, hashedPassword } = value;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: { email, name, hashedPassword },
        select: { id: true, email: true, name: true },
      });
      const csrfToken=setJwtCookie(req,res,newUser)

      const welcomeTaskData = [
        {
          title: "Complete your profile",
          userId: newUser.id,
          priority: "medium",
        },
        { title: "Add your first task", userId: newUser.id, priority: "high" },
        { title: "Explore the app", userId: newUser.id, priority: "low" },
      ];
      await tx.task.createMany({ data: welcomeTaskData });

      const welcomeTasks = await tx.task.findMany({
        where: {
          userId: newUser.id,
          title: { in: welcomeTaskData.map((t) => t.title) },
        },
        select: {
          id: true,
          title: true,
          isCompleted: true,
          userId: true,
          priority: true,
        },
      });

      return { user: newUser, welcomeTasks,csrfToken };
    });

    // global.user_id = result.user.id;
    return res.status(201).json({
      user: result.user,
      welcomeTasks: result.welcomeTasks,
      transactionStatus: "success",
      csrfToken:result.csrfToken,
    });
  } catch (err) {
      console.error("register error:", err);
      if (err.code === "P2002") {
        return res.status(400).json({ error: "Email already registered" });
      }
      return next(err);
    }
  }
async function logon(req, res) {
  if (!req.body) req.body = {};
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(401).json({ message: "invalid credentials" });
  }
  const emailToLower = email.toLowerCase();

  const user = await prisma.user.findUnique({
    where: { email: emailToLower },
  });
  if (!user) {
    return res.status(401).json({ message: "Invalid credentials" });
  }
  if (!(await comparePassword(password, user.hashedPassword))) {
    return res.status(401).json({ message: "invalid credentials" });
  }

const csrfToken=setJwtCookie(req,res,user)
  return res.status(200).json({
    name: user.name,
    email: user.email,
    csrfToken:csrfToken,
  });
}

function logoff(req, res) {
  res.clearCookie("jwt",cookieFlags(req))
  return res.status(200).json({ message: "Logged off" });
}

module.exports = { logon, logoff, register,googleLogon }; 