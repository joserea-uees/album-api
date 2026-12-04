import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { createValidationPipe } from './common/validation.pipe.js';
import { TypeOrmExceptionFilter } from './common/typeorm-exception.filter.js';

/** Configuración HTTP compartida por el servidor y las pruebas. */
export function configurarApp(app: INestApplication) {
  const config = app.get(ConfigService);
  app.setGlobalPrefix('api');
  app.use(helmet());
  app.enableCors({
    origin: config
      .get<string>('CORS_ORIGIN', 'http://localhost:4200')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  });
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new TypeOrmExceptionFilter());

  const document = new DocumentBuilder()
    .setTitle('Álbum API')
    .setDescription('API REST del álbum de fotos')
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () =>
    SwaggerModule.createDocument(app, document),
  );
}
