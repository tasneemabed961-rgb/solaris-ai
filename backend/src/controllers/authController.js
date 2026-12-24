// ============================================================================
// SOLARIS AI - Authentication Controller
// Handles registration, login, and current session lookup with MySQL + bcrypt.
// ============================================================================

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { pool } = require('../config/db');

// --- Validation Schemas ---
const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(160),
  password: z.string().min(8).max(128),
  role: z.enum(['user', 'technician']).optional().default('user'),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

function signToken(user) {
  const secret = process.env.JWT_SECRET;
  const expiresIn = process.env.JWT_EXPIRES_IN || '7d';
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    secret,
    { expiresIn }
  );
}

// --- POST /api/auth/register ---
async function register(req, res, next) {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid registration data.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const { fullName, email, password, role } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    // Check if email already exists
    const [existing] = await pool.query(
      'SELECT id FROM users WHERE email = ? LIMIT 1',
      [normalizedEmail]
    );
    if (existing.length > 0) {
      return res.status(409).json({
        status: 'error',
        message: 'An account with this email already exists.',
      });
    }

    // Resolve role_id (admin is never allowed on public registration)
    const [roles] = await pool.query(
      'SELECT id, name FROM roles WHERE name = ? LIMIT 1',
      [role]
    );
    if (roles.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid role selected.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const [result] = await pool.query(
      `INSERT INTO users (role_id, full_name, email, password_hash)
       VALUES (?, ?, ?, ?)`,
      [roles[0].id, fullName, normalizedEmail, passwordHash]
    );

    const newUser = {
      id: result.insertId,
      fullName,
      email: normalizedEmail,
      role: roles[0].name,
    };

    const token = signToken(newUser);

    return res.status(201).json({
      status: 'ok',
      message: 'Account created successfully.',
      token,
      user: newUser,
    });
  } catch (error) {
    return next(error);
  }
}

// --- POST /api/auth/login ---
async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide a valid email and password.',
      });
    }

    const { email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.password_hash, u.is_active, r.name AS role
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.email = ?
       LIMIT 1`,
      [normalizedEmail]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    const dbUser = rows[0];
    if (!dbUser.is_active) {
      return res.status(403).json({
        status: 'error',
        message: 'This account is inactive. Contact an administrator.',
      });
    }

    const passwordMatches = await bcrypt.compare(password, dbUser.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    const userPayload = {
      id: dbUser.id,
      fullName: dbUser.full_name,
      email: dbUser.email,
      role: dbUser.role,
    };

    const token = signToken(userPayload);

    return res.status(200).json({
      status: 'ok',
      message: 'Signed in successfully.',
      token,
      user: userPayload,
    });
  } catch (error) {
    return next(error);
  }
}

// --- GET /api/auth/me ---
async function getCurrentUser(req, res, next) {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.full_name, u.email, u.is_active, r.name AS role, u.created_at
       FROM users u
       INNER JOIN roles r ON r.id = u.role_id
       WHERE u.id = ?
       LIMIT 1`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found.',
      });
    }

    const u = rows[0];
    return res.status(200).json({
      status: 'ok',
      user: {
        id: u.id,
        fullName: u.full_name,
        email: u.email,
        role: u.role,
        isActive: Boolean(u.is_active),
        createdAt: u.created_at,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  register,
  login,
  getCurrentUser,
};