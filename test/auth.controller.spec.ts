import 'reflect-metadata';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { AuthController } from '../dist/auth/auth.controller.js';
import { AuthService } from '../dist/auth/auth.service.js';
import { UsuariosService } from '../dist/usuarios/usuarios.service.js';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from '../dist/auth/auth.guard.js';
import { RolesGuard } from '../dist/auth/roles.guard.js';
import { FotosController } from '../dist/fotos/fotos.controller.js';
import { FotosService } from '../dist/fotos/fotos.service.js';
import { AlbumesController } from '../dist/albumes/albumes.controller.js';
import { AlbumesService } from '../dist/albumes/albumes.service.js';

describe('Controlador de autenticación HTTP', () => {
  let app;
  const jwt = new JwtService({ secret: 'controller-test-secret' });
  const usuario = {
    id: 7,
    nombre: 'Ana',
    email: 'ana@example.com',
    rol: 'usuario',
  };
  const usuarios = { findById: vi.fn(async () => usuario) };
  const recursos = {
    findAll: vi.fn(async () => []),
    findOne: vi.fn(async () => ({ id: 1 })),
    findFotos: vi.fn(async () => []),
    create: vi.fn(async () => ({ id: 1 })),
    update: vi.fn(async () => ({ id: 1 })),
    remove: vi.fn(async () => undefined),
  };
  const auth = {
    registro: vi.fn(async () => usuario),
    login: vi.fn(async () => ({
      access_token: await jwt.signAsync({ sub: 7 }),
    })),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController, FotosController, AlbumesController],
      providers: [
        { provide: APP_GUARD, useClass: AuthGuard },
        { provide: APP_GUARD, useClass: RolesGuard },
        { provide: FotosService, useValue: recursos },
        { provide: AlbumesService, useValue: recursos },
        { provide: AuthService, useValue: auth },
        { provide: UsuariosService, useValue: usuarios },
        { provide: JwtService, useValue: jwt },
      ],
    }).compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('permite registro público con 201 y login público con 200', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/registro')
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({})
      .expect(200);
  });

  it('rechaza el perfil sin token o con token inválido', async () => {
    await request(app.getHttpServer()).get('/api/auth/perfil').expect(401);
    await request(app.getHttpServer())
      .get('/api/auth/perfil')
      .set('Authorization', 'Bearer invalido')
      .expect(401);
    expect(usuarios.findById).not.toHaveBeenCalled();
  });

  it('devuelve el perfil del dueño del token', async () => {
    const token = await jwt.signAsync({ sub: 7 });
    const response = await request(app.getHttpServer())
      .get('/api/auth/perfil')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(usuarios.findById).toHaveBeenCalledWith(7);
    expect(response.body).toEqual(usuario);
    expect(response.body).not.toHaveProperty('password');
  });

  it('permite consultar fotos sin sesión', async () => {
    await request(app.getHttpServer()).get('/api/fotos').expect(200);
    await request(app.getHttpServer()).get('/api/fotos/1').expect(200);
  });

  it('exige sesión para crear y editar fotos', async () => {
    const token = await jwt.signAsync({ sub: 7, rol: 'usuario' });
    for (const [method, path, status] of [
      ['post', '/api/fotos', 201],
      ['patch', '/api/fotos/1', 200],
    ]) {
      await request(app.getHttpServer())[method](path).send({}).expect(401);
      await request(app.getHttpServer())
        [method](path)
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(status);
    }
  });

  it('solo permite eliminar fotos con rol admin', async () => {
    await request(app.getHttpServer()).delete('/api/fotos/1').expect(401);
    const user = await jwt.signAsync({ sub: 7, rol: 'usuario' });
    await request(app.getHttpServer())
      .delete('/api/fotos/1')
      .set('Authorization', `Bearer ${user}`)
      .expect(403);
    const admin = await jwt.signAsync({ sub: 8, rol: 'admin' });
    await request(app.getHttpServer())
      .delete('/api/fotos/1')
      .set('Authorization', `Bearer ${admin}`)
      .expect(204);
  });

  it('mantiene público todo el controlador de álbumes', async () => {
    await request(app.getHttpServer()).get('/api/albumes').expect(200);
    await request(app.getHttpServer()).get('/api/albumes/1').expect(200);
    await request(app.getHttpServer()).get('/api/albumes/1/fotos').expect(200);
    await request(app.getHttpServer())
      .post('/api/albumes')
      .send({})
      .expect(201);
    await request(app.getHttpServer())
      .patch('/api/albumes/1')
      .send({})
      .expect(200);
    await request(app.getHttpServer()).delete('/api/albumes/1').expect(204);
  });
});
