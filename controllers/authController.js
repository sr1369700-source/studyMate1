const { check, validationResult } = require("express-validator");
const User = require("../models/user");
const bcrypt = require("bcryptjs");
const { signAuthToken, getRequestUser, verifyGoogleCredential } = require("../utils/jwtAuth");

exports.getLogin = (req, res, next) => {
  res.json({
    success: true,
    pageTitle: "Login",
    currentPage: "login",
    isLoggedIn: false,
  });
};

exports.getSignup = (req, res, next) => {
  res.json({
    success: true,
    pageTitle: "Signup",
    currentPage: "signup",
    isLoggedIn: false,
  });
};

exports.checkSession = (req, res, next) => {
  const user = getRequestUser(req);
  if (user) {
    res.json({
      success: true,
      isLoggedIn: true,
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        userType: user.userType,
        profilePicture: user.profilePicture || '',
      },
    });
  } else {
    res.json({
      success: true,
      isLoggedIn: false,
      user: null,
    });
  }
};

function normalizeUserEmail(rawEmail) {
  if (!rawEmail || typeof rawEmail !== 'string') return '';
  const trimmed = rawEmail.trim().toLowerCase();
  const parts = trimmed.split('@');
  if (parts.length === 2 && (parts[1] === 'gmail.com' || parts[1] === 'googlemail.com')) {
    const cleanUser = parts[0].split('+')[0].replace(/\./g, '');
    return `${cleanUser}@gmail.com`;
  }
  return trimmed;
}

exports.postSignup = [
  check("name")
  .trim()
  .isLength({min: 2})
  .withMessage("Name should be atleast 2 characters long"),

  check("email")
  .isEmail()
  .withMessage("Please enter a valid email"),

  check("password")
  .isLength({min: 6})
  .withMessage("Password should be atleast 6 characters long")
  .trim(),
  
  async (req, res, next) => {
    const {name, email, password} = req.body;
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const firstMsg = errors.array()[0].msg;
      return res.status(422).json({
        success: false,
        error: firstMsg,
        message: firstMsg,
        errors: errors.array().map(err => err.msg),
      });
    }

    try {
      const normalizedEmail = normalizeUserEmail(email);
      const rawLower = email ? email.trim().toLowerCase() : '';

      // Check if user already exists (check both raw and normalized)
      const existingUser = await User.findOne({
        $or: [
          { email: rawLower },
          { email: normalizedEmail }
        ]
      });

      if (existingUser) {
        return res.status(422).json({
          success: false,
          error: "User with this email already exists",
          message: "User with this email already exists. Please log in instead.",
          errors: ["User with this email already exists"],
        });
      }

      const hashedPassword = await bcrypt.hash(password, 12);
      const user = new User({
        firstName: name.split(' ')[0] || name,
        lastName: name.split(' ').slice(1).join(' ') || '',
        email: normalizedEmail,
        password: hashedPassword,
        userType: 'guest'
      });
      
      await user.save();

      // Auto-login after signup
      req.session.isLoggedIn = true;
      req.session.user = user;
      await req.session.save();

      res.status(201).json({
        success: true,
        message: "User created successfully",
        token: signAuthToken(user),
        user: {
          _id: user._id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          userType: user.userType,
        },
      });
    } catch (err) {
      console.error('Signup error:', err);
      const errMsg = err.message || "Signup failed. Please try again.";
      return res.status(422).json({
        success: false,
        error: errMsg,
        message: errMsg,
        errors: [errMsg],
      });
    }
  }
]

exports.postLogin = async (req, res, next) => {
  try {
    const {email, password} = req.body;
    if (!email || !password) {
      return res.status(422).json({
        success: false,
        error: "Email and password are required",
        message: "Email and password are required",
        errors: ["Email and password are required"],
      });
    }

    const normalizedEmail = normalizeUserEmail(email);
    const rawLower = email.trim().toLowerCase();

    let user = await User.findOne({
      $or: [
        { email: rawLower },
        { email: normalizedEmail }
      ]
    });

    // Auto-provision demo student account if requested
    if (!user && (normalizedEmail === 'aarav.sharma@studymate.ac.in' || rawLower === 'aarav.sharma@studymate.ac.in')) {
      const hashedPassword = await bcrypt.hash('StudyMate@2026', 12);
      user = new User({
        firstName: 'Aarav',
        lastName: 'Sharma',
        email: 'aarav.sharma@studymate.ac.in',
        password: hashedPassword,
        userType: 'student'
      });
      await user.save();
    }

    if (!user) {
      return res.status(422).json({
        success: false,
        error: "User does not exist with this email",
        message: "User does not exist with this email. Please check your email or sign up.",
        errors: ["User does not exist with this email"],
        oldInput: {email},
      });
    }

    if (!user.password) {
      return res.status(422).json({
        success: false,
        error: "Please sign in with Google for this account",
        message: "This account was created with Google Sign-In. Please click Continue with Google.",
        errors: ["This account was created with Google Sign-In. Please click Continue with Google."],
        oldInput: {email},
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(422).json({
        success: false,
        error: "Invalid password",
        message: "Invalid password. Please check your credentials.",
        errors: ["Invalid password"],
        oldInput: {email},
      });
    }

    req.session.isLoggedIn = true;
    req.session.user = user;
    await req.session.save();

    res.json({
      success: true,
      message: "Login successful",
      token: signAuthToken(user),
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        userType: user.userType,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({
      success: false,
      error: "Internal server error during login",
      message: err.message || "An unexpected error occurred during login. Please try again.",
      errors: [err.message || "An unexpected error occurred during login"]
    });
  }
}

exports.postLogout = (req, res, next) => {
  req.session.destroy(() => {
    res.json({
      success: true,
      message: "Logout successful",
    });
  })
}

exports.postGoogleLogin = async (req, res, next) => {
  const { credential, accessToken } = req.body || {};
  if (!credential && !accessToken) {
    return res.status(422).json({
      success: false,
      error: "Google login failed: missing token",
      message: "Google login failed: missing Google credential or access token",
      errors: ["Missing Google credential or access token"],
    });
  }

  try {
    const verified = await verifyGoogleCredential({ credential, accessToken });
    const { email, name, picture, sub } = verified;
    const normalizedEmail = normalizeUserEmail(email);
    const rawLower = email.trim().toLowerCase();

    // Check if user already exists by googleId, raw email, or normalized email
    let user = await User.findOne({
      $or: [
        ...(sub ? [{ googleId: sub }] : []),
        { email: rawLower },
        { email: normalizedEmail }
      ]
    });

    if (!user) {
      const parts = (name || 'Google User').trim().split(/\s+/);
      const firstName = parts[0] || 'User';
      const lastName = parts.slice(1).join(' ') || '';

      user = new User({
        firstName,
        lastName,
        email: normalizedEmail,
        googleId: sub || undefined,
        authProvider: 'google',
        authMethod: 'google',
        profilePicture: picture || '',
        emailVerified: true,
        userType: 'guest'
      });
      await user.save();
    } else {
      let modified = false;
      if (sub && !user.googleId) {
        user.googleId = sub;
        modified = true;
      }
      if (picture && !user.profilePicture) {
        user.profilePicture = picture;
        modified = true;
      }
      if (modified) {
        await user.save();
      }
    }

    req.session.isLoggedIn = true;
    req.session.user = user;
    await req.session.save();

    res.json({
      success: true,
      message: "Google login successful",
      token: signAuthToken(user),
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        userType: user.userType,
        profilePicture: user.profilePicture
      }
    });
  } catch (err) {
    console.error('Google login error:', err);
    res.status(401).json({
      success: false,
      error: err.message || "Failed to process Google sign-in",
      message: err.message || "Failed to process Google sign-in",
      errors: [err.message || "Failed to process Google sign-in"]
    });
  }
};
