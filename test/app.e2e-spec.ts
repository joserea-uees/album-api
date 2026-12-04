import 'reflect-metadata';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import request from 'supertest';
import { configurarApp } from '../dist/app.setup.js';
import { FotosController } from '../dist/fotos/fotos.controller.js';
import { FotosService } from '../dist/fotos/fotos.service.js';

let app;
beforeAll(async () => {
  const module = await Test.createTestingModule({
    controllers: [FotosController],
    providers: [
      {
        provide: ConfigService,
        useValue: new ConfigService({
          CORS_ORIGIN: 'http://localhost:4200, https://album.example',
        }),
      },
      {
        provide: FotosService,
        useValue: {
          findAll: async (query) => ({
            data: [],
            total: 0,
            page: query.page ?? 1,
            limit: query.limit ?? 12,
          }),
        },
      },
    ],
  }).compile();
  app = module.createNestApplication();
  configurarApp(app);
  await app.init();
});
afterAll(async () => {
  await app?.close();
});

it('permite el preflight de Angular con Authorization y PATCH', async () => {
  const response = await request(app.getHttpServer())
    .options('/api/fotos/1')
    .set('Origin', 'http://localhost:4200')
    .set('Access-Control-Request-Method', 'PATCH')
    .set('Access-Control-Request-Headers', 'authorization,content-type')
    .expect(204);
  expect(response.headers['access-control-allow-origin']).toBe(
    'http://localhost:4200',
  );
  expect(response.headers['access-control-allow-methods']).toContain('PATCH');
  expect(response.headers['access-control-allow-headers']).toContain(
    'authorization',
  );
});

it('recorta los orígenes configurados y no autoriza otros dominios', async () => {
  const allowed = await request(app.getHttpServer())
    .get('/api/fotos')
    .set('Origin', 'https://album.example')
    .expect(200);
  expect(allowed.headers['access-control-allow-origin']).toBe(
    'https://album.example',
  );
  const denied = await request(app.getHttpServer())
    .get('/api/fotos')
    .set('Origin', 'https://otro.example')
    .expect(200);
  expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  expect(denied.headers['x-content-type-options']).toBe('nosniff');
});

it('aplica la validación real a las consultas HTTP', async () => {
  await request(app.getHttpServer()).get('/api/fotos?limit=51').expect(400);
  await request(app.getHttpServer()).get('/api/fotos?extra=1').expect(400);
  const response = await request(app.getHttpServer())
    .get('/api/fotos?page=2&limit=5')
    .expect(200);
  expect(response.body).toMatchObject({ page: 2, limit: 5 });
});

it('publica Swagger con DTOs y distingue rutas públicas de protegidas', async () => {
  await request(app.getHttpServer()).get('/docs/').expect(200);
  const { body } = await request(app.getHttpServer())
    .get('/docs-json')
    .expect(200);
  expect(body.paths['/api/fotos'].get.security ?? []).toEqual([]);
  expect(body.paths['/api/fotos'].post.security).toEqual([{ bearer: [] }]);
  expect(body.components.schemas.CreateFotoDto.properties).toHaveProperty(
    'titulo',
  );
  expect(body.components.schemas.UpdateFotoDto.required ?? []).toEqual([]);
});
