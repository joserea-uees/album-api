import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { ConfigService } from '@nestjs/config';
import { configurarApp } from './app.setup.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);
  const config = app.get(ConfigService);
  await app.listen(Number(config.get<string>('PORT', '3000')));
}
await bootstrap();
