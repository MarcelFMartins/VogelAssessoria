'use strict';
// Uso: npm run create-admin -- "Nome" email@dominio.com "senha-forte"
const bcrypt = require('bcryptjs');
const { knex, init } = require('../db');

(async () => {
  const [name, email, password] = process.argv.slice(2);
  if (!name || !email || !password || password.length < 8) {
    console.error('Uso: npm run create-admin -- "Nome" email@dominio.com "senha (mín. 8 caracteres)"');
    process.exit(1);
  }
  await init();
  const mail = email.toLowerCase().trim();
  const hash = await bcrypt.hash(password, 12);
  const existing = await knex('users').where({ email: mail }).first();
  if (existing) {
    await knex('users').where({ id: existing.id }).update({ name, password_hash: hash, active: true, password_changed_at: new Date(), updated_at: new Date() });
    console.log(`Usuário ${mail} atualizado (senha redefinida).`);
  } else {
    await knex('users').insert({ name, email: mail, password_hash: hash, password_changed_at: new Date() });
    console.log(`Usuário master ${mail} criado.`);
  }
  await knex.destroy();
})().catch(err => { console.error(err); process.exit(1); });
