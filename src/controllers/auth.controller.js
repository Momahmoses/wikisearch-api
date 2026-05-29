'use strict';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../config/database');
const { success, created, error } = require('../utils/response');

async function register(req, res, next) {
  try {
    const { username, email, password, display_name } = req.body;
    if (!username || !email || !password) return error(res, 'username, email and password are required.', 400);

    const exists = await query('SELECT id FROM users WHERE email=$1 OR username=$2', [email, username]);
    if (exists.rows.length) return error(res, 'Email or username already taken.', 409);

    const hash = await bcrypt.hash(password, 10);
    const result = await query(
      `INSERT INTO users (username, email, password_hash, display_name, role) VALUES ($1,$2,$3,$4,'editor')
       RETURNING id, username, email, display_name, role, edit_count, created_at`,
      [username, email, hash, display_name || username]
    );
    const user = result.rows[0];
    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    return created(res, { user, token }, 'Account created.');
  } catch (err) { next(err); }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    if (!email || !password) return error(res, 'email and password are required.', 400);

    const result = await query('SELECT * FROM users WHERE email=$1', [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) return error(res, 'Invalid credentials.', 401);

    const token = jwt.sign({ id: user.id, username: user.username, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
    const { password_hash, ...safe } = user;
    return success(res, { user: safe, token });
  } catch (err) { next(err); }
}

async function getMe(req, res, next) {
  try {
    const result = await query(
      'SELECT id, username, email, display_name, role, edit_count, created_at FROM users WHERE id=$1',
      [req.user.id]
    );
    if (!result.rows.length) return error(res, 'User not found.', 404);
    return success(res, result.rows[0]);
  } catch (err) { next(err); }
}

module.exports = { register, login, getMe };
