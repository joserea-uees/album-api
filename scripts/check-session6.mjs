import 'reflect-metadata';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import bcrypt from 'bcryptjs';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { FotosModule } from '../dist/fotos/fotos.module.js';
import { AlbumesModule } from '../dist/albumes/albumes.module.js';
import { AuthModule } from '../dist/auth/auth.module.js';
import { Album } from '../dist/albumes/entities/album.entity.js';
import { Foto } from '../dist/fotos/entities/foto.entity.js';
import { Etiqueta } from '../dist/fotos/entities/etiqueta.entity.js';
import { Usuario } from '../dist/usuarios/entities/usuario.entity.js';
import { configurarApp } from '../dist/app.setup.js';
import { cargarDatos } from '../dist/seed-data.js';
import { AlinearUsuarioSesion61796342400000 } from '../dist/migrations/1796342400000-AlinearUsuarioSesion6.js';

const env = { ...parseEnv(readFileSync('.env', 'utf8')), ...process.env };
const schema = `session6_${Date.now()}`;
const options = {
  type: 'postgres',
  host: env.DB_HOST,
  port: Number(env.DB_PORT || 5432),
  username: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
};
const admin = await new DataSource(options).initialize();
let app;
let migrationDs;
try {
  await admin.query(`CREATE SCHEMA "${schema}"`);
  // Reproduce el esquema anterior y demuestra que el renombrado conserva datos.
  await admin.query(
    `CREATE TYPE "${schema}".usuarios_role_enum AS ENUM ('user', 'admin')`,
  );
  await admin.query(`CREATE TABLE "${schema}".usuarios (
    id SERIAL PRIMARY KEY, nombre varchar(80) NOT NULL, email varchar NOT NULL UNIQUE,
    password varchar NOT NULL, role "${schema}".usuarios_role_enum NOT NULL DEFAULT 'user',
    "createdAt" timestamp NOT NULL DEFAULT now())`);
  const originalHash = await bcrypt.hash('Original123', 10);
  await admin.query(
    `INSERT INTO "${schema}".usuarios(nombre,email,password) VALUES ($1,$2,$3)`,
    ['Anterior', 'anterior@example.com', originalHash],
  );
  migrationDs = await new DataSource({
    ...options,
    schema,
    migrations: [AlinearUsuarioSesion61796342400000],
  }).initialize();
  await migrationDs.runMigrations();
  const [anterior] = await admin.query(`SELECT * FROM "${schema}".usuarios`);
  assert.equal(anterior.rol, 'usuario');
  assert.equal(anterior.password, originalHash);
  assert.ok(anterior.creadoEn);
  assert.equal(anterior.createdAt, undefined);
  await migrationDs.undoLastMigration();
  const [revertido] = await admin.query(`SELECT * FROM "${schema}".usuarios`);
  assert.equal(revertido.role, 'user');
  assert.equal(revertido.password, originalHash);
  await migrationDs.runMigrations();
  await migrationDs.destroy();

  class TestModule {}
  Module({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [
          () => ({
            JWT_SECRET: 'session6-isolated-test-secret',
            JWT_EXPIRES_IN: '1h',
          }),
        ],
      }),
      TypeOrmModule.forRoot({
        ...options,
        schema,
        entities: [Album, Foto, Etiqueta, Usuario],
        synchronize: true,
        retryAttempts: 0,
      }),
      FotosModule,
      AlbumesModule,
      AuthModule,
    ],
  })(TestModule);
  app = await NestFactory.create(TestModule, { logger: false });
  configurarApp(app);
  const ds = app.get(DataSource);
  await cargarDatos(ds);
  assert.equal(await ds.getRepository(Foto).count(), 20);
  assert.equal(await ds.getRepository(Album).count(), 3);
  assert.equal(await ds.getRepository(Etiqueta).count(), 6);
  const seedAdmin = await ds.getRepository(Usuario).findOne({
    where: { email: 'admin@album.com' },
    select: { id: true, password: true, rol: true },
  });
  assert.equal(seedAdmin.rol, 'admin');
  assert.ok(await bcrypt.compare('Admin12345', seedAdmin.password));
  const seedFotos = await ds
    .getRepository(Foto)
    .find({ relations: { autor: true } });
  assert.ok(seedFotos.every((f) => f.autor.id === seedAdmin.id));
  await cargarDatos(ds);
  const seedAdminAgain = await ds.getRepository(Usuario).findOne({
    where: { email: 'admin@album.com' },
    select: { id: true, password: true },
  });
  assert.equal(seedAdminAgain.id, seedAdmin.id);
  assert.equal(seedAdminAgain.password, seedAdmin.password);
  await app.listen(0, '127.0.0.1');
  const base = `${await app.getUrl()}/api`;
  async function request(path, method = 'GET', body, token) {
    const res = await fetch(`${base}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    return {
      status: res.status,
      body: text ? JSON.parse(text) : undefined,
      text,
    };
  }
  // Requisitos de relaciones y consultas de sesión 4 con PostgreSQL real.
  const listado = await request(
    '/fotos?min=0&max=5&q=FOTO&page=1&limit=3&orden=asc',
  );
  assert.equal(listado.status, 200);
  assert.equal(listado.body.total, 20);
  assert.equal(listado.body.data.length, 3);
  assert.equal(listado.body.page, 1);
  assert.equal(listado.body.limit, 3);
  assert.ok(listado.body.data.every((f) => f.album && f.etiquetas.length > 0));
  const asc = await request('/fotos?orden=asc&limit=50');
  const desc = await request('/fotos?orden=desc&limit=50');
  for (let i = 1; i < 20; i++) {
    assert.ok(
      asc.body.data[i - 1].calificacion <= asc.body.data[i].calificacion,
    );
    assert.ok(
      desc.body.data[i - 1].calificacion >= desc.body.data[i].calificacion,
    );
  }
  const etiqueta = asc.body.data[0].etiquetas[0].texto;
  const filtradas = await request(
    `/fotos?etiqueta=${encodeURIComponent(etiqueta)}&limit=50`,
  );
  assert.ok(filtradas.body.total > 0);
  assert.ok(
    filtradas.body.data.every((f) =>
      f.etiquetas.some((e) => e.texto === etiqueta),
    ),
  );
  const albumId = asc.body.data[0].album.id;
  const albumFotos = await request(`/albumes/${albumId}/fotos`);
  assert.equal(albumFotos.status, 200);
  assert.ok(albumFotos.body.fotos.some((f) => f.id === asc.body.data[0].id));
  assert.equal((await request('/albumes/2147483647/fotos')).status, 404);
  assert.equal((await request('/fotos?min=abc')).status, 400);
  assert.equal((await request('/fotos?min=4&max=2')).status, 400);
  const credenciales = {
    nombre: 'Ana',
    email: 'ana@example.com',
    password: 'Secreta123',
  };
  let res = await request('/auth/registro', 'POST', credenciales);
  assert.equal(res.status, 201);
  assert.equal(res.body.rol, 'usuario');
  assert.ok(res.body.creadoEn);
  assert.equal(res.body.role, undefined);
  assert.equal(res.body.password, undefined);
  const usuarioId = res.body.id;
  assert.equal(
    (await request('/auth/registro', 'POST', credenciales)).status,
    409,
  );
  assert.equal(
    (await request('/auth/registro', 'POST', { ...credenciales, rol: 'admin' }))
      .status,
    400,
  );
  assert.equal(
    (
      await request('/auth/login', 'POST', {
        ...credenciales,
        nombre: undefined,
        password: 'incorrecta',
      })
    ).status,
    401,
  );
  const login = await request('/auth/login', 'POST', {
    email: credenciales.email,
    password: credenciales.password,
  });
  assert.equal(login.status, 200);
  const token = login.body.access_token;
  const adminLogin = await request('/auth/login', 'POST', {
    email: 'admin@album.com',
    password: 'Admin12345',
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.body.access_token;
  assert.equal((await request('/auth/perfil')).status, 401);
  assert.equal(
    (await request('/auth/perfil', 'GET', undefined, 'invalido')).status,
    401,
  );
  res = await request('/auth/perfil', 'GET', undefined, token);
  assert.equal(res.status, 200);
  assert.equal(res.body.id, usuarioId);
  assert.equal(res.body.password, undefined);
  const foto = {
    titulo: 'Prueba de autor',
    ruta: 'https://example.com/foto.jpg',
    calificacion: 4,
  };
  assert.equal((await request('/fotos', 'POST', foto)).status, 401);
  res = await request('/fotos', 'POST', foto, token);
  assert.equal(res.status, 201);
  const fotoId = res.body.id;
  assert.equal(res.body.autor.id, usuarioId);
  assert.equal(res.body.autor.password, undefined);
  assert.equal(
    (await request(`/fotos/${fotoId}`, 'PATCH', { calificacion: 3 })).status,
    401,
  );
  assert.equal(
    (await request(`/fotos/${fotoId}`, 'PATCH', { calificacion: 3 }, token))
      .status,
    200,
  );
  const otra = {
    nombre: 'Otra',
    email: 'otra@example.com',
    password: 'Secreta123',
  };
  await request('/auth/registro', 'POST', otra);
  const otroToken = (
    await request('/auth/login', 'POST', {
      email: otra.email,
      password: otra.password,
    })
  ).body.access_token;
  assert.equal(
    (await request(`/fotos/${fotoId}`, 'PATCH', { calificacion: 1 }, otroToken))
      .status,
    403,
  );
  assert.equal((await request(`/fotos/${fotoId}`)).body.calificacion, 3);
  assert.equal(
    (
      await request(
        `/fotos/${fotoId}`,
        'PATCH',
        { calificacion: 5 },
        adminToken,
      )
    ).status,
    200,
  );
  assert.equal((await request(`/fotos/${fotoId}`, 'DELETE')).status, 401);
  assert.equal(
    (await request(`/fotos/${fotoId}`, 'DELETE', undefined, token)).status,
    403,
  );
  res = await request(`/fotos/${fotoId}`, 'DELETE', undefined, adminToken);
  assert.equal(res.status, 204);
  assert.equal(res.text, '');
  assert.equal((await request(`/fotos/${fotoId}`)).status, 404);
  assert.equal((await request('/albumes')).status, 200);
  console.log(
    'OK sesión 6: migración reversible conserva cuentas; seed con admin y autores; registro/login/perfil reales; 401/403; edición por autor/admin; DELETE 204 sin hash expuesto.',
  );
} finally {
  if (app) await app.close();
  if (migrationDs?.isInitialized) await migrationDs.destroy();
  await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  await admin.destroy();
}
