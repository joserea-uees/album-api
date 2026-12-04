import { AlinearUsuarioSesion61796342400000 } from './migrations/1796342400000-AlinearUsuarioSesion6.js';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FotosModule } from './fotos/fotos.module.js';
import { AlbumesModule } from './albumes/albumes.module.js';
import { UsuariosModule } from './usuarios/usuarios.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('DB_HOST'),
        port: Number(config.get<string>('DB_PORT', '5432')),
        username: config.get<string>('DB_USER'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_NAME'),
        autoLoadEntities: true,
        migrations: [AlinearUsuarioSesion61796342400000],
        migrationsRun: true,
        synchronize: config.get<string>('NODE_ENV') !== 'production',
      }),
    }),
    FotosModule,
    AlbumesModule,
    UsuariosModule,
    AuthModule,
  ],
})
export class AppModule {}
