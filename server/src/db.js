'use strict';
const knexFactory = require('knex');
const bcrypt = require('bcryptjs');
const config = require('./config');

const knex = knexFactory({ ...config.db, pool: { min: 0, max: 10 } });
const isMysql = config.db.client === 'mysql2';

function longText(t, name) { return isMysql ? t.text(name, 'mediumtext') : t.text(name); }

async function migrate() {
  if (!(await knex.schema.hasTable('users'))) {
    await knex.schema.createTable('users', t => {
      t.increments('id').primary();
      t.string('name', 120).notNullable();
      t.string('email', 190).notNullable().unique();
      t.string('password_hash', 120).notNullable();
      t.boolean('active').notNullable().defaultTo(true);
      t.timestamp('password_changed_at').nullable();
      t.timestamp('last_login_at').nullable();
      t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
      t.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
    });
  }

  if (!(await knex.schema.hasTable('candidates'))) {
    await knex.schema.createTable('candidates', t => {
      t.increments('id').primary();
      t.string('name', 160).notNullable();
      t.string('phone', 30).notNullable().defaultTo('');
      t.string('email', 190).notNullable().defaultTo('');
      t.string('position', 120).notNullable().defaultTo('');
      t.string('status', 30).notNullable().defaultTo('novo');
      t.integer('rating').notNullable().defaultTo(0);
      t.string('source', 20).notNullable().defaultTo('site');
      t.text('tags').nullable();
      t.string('test_token', 80).notNullable().unique();
      t.string('test_status', 20).notNullable().defaultTo('pendente');
      t.text('answers').nullable();
      t.integer('score_d').nullable();
      t.integer('score_i').nullable();
      t.integer('score_s').nullable();
      t.integer('score_c').nullable();
      t.string('profile', 8).nullable();
      t.timestamp('test_started_at').nullable();
      t.timestamp('test_completed_at').nullable();
      t.integer('test_duration_sec').nullable();
      longText(t, 'competencies');
      longText(t, 'interview');
      longText(t, 'swot');
      longText(t, 'opinion');
      t.timestamp('consent_at').nullable();
      t.string('ip', 64).nullable();
      t.string('user_agent', 400).nullable();
      t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
      t.timestamp('updated_at').notNullable().defaultTo(knex.fn.now());
      t.index(['email']);
      t.index(['status']);
      t.index(['created_at']);
    });
  }

  if (!(await knex.schema.hasTable('files'))) {
    await knex.schema.createTable('files', t => {
      t.increments('id').primary();
      t.integer('candidate_id').unsigned().notNullable().references('id').inTable('candidates').onDelete('CASCADE');
      t.string('filename', 255).notNullable();
      t.string('mime', 100).notNullable();
      t.integer('size').notNullable();
      t.string('sha256', 64).notNullable();
      if (isMysql) t.specificType('data', 'LONGBLOB').notNullable();
      else t.binary('data').notNullable();
      t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
      t.index(['candidate_id']);
    });
  }

  if (!(await knex.schema.hasTable('notes'))) {
    await knex.schema.createTable('notes', t => {
      t.increments('id').primary();
      t.integer('candidate_id').unsigned().notNullable().references('id').inTable('candidates').onDelete('CASCADE');
      t.integer('user_id').unsigned().nullable().references('id').inTable('users').onDelete('SET NULL');
      t.string('user_name', 120).nullable();
      t.text('body').notNullable();
      t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
      t.index(['candidate_id']);
    });
  }

  if (!(await knex.schema.hasTable('activity'))) {
    await knex.schema.createTable('activity', t => {
      t.increments('id').primary();
      t.integer('candidate_id').unsigned().nullable().references('id').inTable('candidates').onDelete('CASCADE');
      t.integer('user_id').unsigned().nullable().references('id').inTable('users').onDelete('SET NULL');
      t.string('user_name', 120).nullable();
      t.string('action', 60).notNullable();
      t.text('details').nullable();
      t.timestamp('created_at').notNullable().defaultTo(knex.fn.now());
      t.index(['candidate_id']);
      t.index(['created_at']);
    });
  }
}

async function seedAdmin() {
  const row = await knex('users').count({ n: '*' }).first();
  const count = Number(row.n);
  const { email, password, name } = config.admin;
  if (count === 0) {
    if (!email || !password) {
      console.warn('[vogel] Nenhum usuário admin cadastrado. Defina ADMIN_EMAIL e ADMIN_PASSWORD e reinicie, ou rode "npm run create-admin".');
      return;
    }
    await knex('users').insert({
      name, email: email.toLowerCase().trim(),
      password_hash: await bcrypt.hash(password, 12), password_changed_at: new Date()
    });
    console.log(`[vogel] Usuário master inicial criado: ${email}`);
  }
}

/* Cria o banco (ex.: vogel_rh) caso ainda não exista no servidor — útil quando o
   banco é um compose já existente e não há acesso ao terminal do container.
   Exige que o usuário informado tenha permissão de CREATE DATABASE. */
function targetDatabase() {
  const c = config.db.connection;
  if (typeof c === 'string' || c.connectionString) {
    const u = new URL(typeof c === 'string' ? c : c.connectionString);
    return { name: decodeURIComponent(u.pathname.replace(/^\//, '')), url: u };
  }
  return { name: c.database, url: null };
}

async function ensureDatabase() {
  const { name, url } = targetDatabase();
  if (!name || !/^[A-Za-z0-9_\-]{1,63}$/.test(name)) throw new Error('Nome de banco inválido para criação automática: ' + name);
  const c = config.db.connection;
  let connection;
  if (url) {
    const u = new URL(url.href);
    u.pathname = isMysql ? '/' : '/postgres';
    connection = isMysql ? u.href : { ...c, connectionString: u.href };
  } else {
    connection = { ...c, database: isMysql ? undefined : 'postgres' };
  }
  const admin = knexFactory({ client: config.db.client, connection, pool: { min: 0, max: 1 } });
  try {
    if (isMysql) await admin.raw('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', [name]);
    else await admin.raw('CREATE DATABASE ??', [name]);
    console.log(`[vogel] Banco "${name}" criado automaticamente.`);
  } finally { await admin.destroy(); }
}

const missingDb = err => err && (err.code === '3D000' || err.code === 'ER_BAD_DB_ERROR' || err.errno === 1049);

async function init() {
  try { await knex.raw('select 1'); }
  catch (err) {
    if (!missingDb(err) || process.env.DB_AUTO_CREATE === 'false') throw err;
    await ensureDatabase();
    await knex.raw('select 1');
  }
  await migrate();
  await seedAdmin();
}

module.exports = { knex, init, isMysql };
