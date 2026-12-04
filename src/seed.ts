import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module.js';
import { cargarDatos } from './seed-data.js';

const app = await NestFactory.createApplicationContext(AppModule);
try {
  await cargarDatos(app.get(DataSource));
  console.log('✓ 3 álbumes, 6 etiquetas y 20 fotos insertadas con autor');
  console.log('Administrador: admin@album.com / Admin12345 (cuenta nueva)');
  console.log('Si el administrador ya existía, se conserva su contraseña.');
} finally {
  await app.close();
}
