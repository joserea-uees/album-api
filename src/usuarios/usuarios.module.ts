import { Module } from '@nestjs/common';
import { UsuariosService } from './usuarios.service.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Usuario } from '../fotos/entities/usuario.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Usuario])],
  providers: [UsuariosService],
  exports: [UsuariosService],
})
export class UsuariosModule {}
