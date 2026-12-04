import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Rol } from '../usuarios/entities/usuario.entity.js';

export interface UsuarioAutenticado {
  sub: number;
  email?: string;
  rol: Rol;
}

export const UsuarioActual = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UsuarioAutenticado =>
    context.switchToHttp().getRequest<{ usuario: UsuarioAutenticado }>()
      .usuario,
);
