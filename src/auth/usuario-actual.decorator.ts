import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Role } from '../fotos/entities/usuario.entity.js';

export interface UsuarioAutenticado {
  sub: number;
  email?: string;
  rol: Role;
}

export const UsuarioActual = createParamDecorator(
  (_data: unknown, context: ExecutionContext): UsuarioAutenticado =>
    context.switchToHttp().getRequest<{ usuario: UsuarioAutenticado }>()
      .usuario,
);
